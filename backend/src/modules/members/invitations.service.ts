import { randomUUID } from "node:crypto";
import { z } from "zod";
import type { Database } from "../../database/client.js";
import type { User } from "../../database/types.js";
import { page } from "../../database/page.js";
import { hash, token } from "../../shared/crypto.js";
import { ensure } from "../../shared/errors.js";
import { managerOf } from "../../shared/permissions.js";
import { email, id, pagination } from "../../shared/schema.js";
import {
  bumpLedger,
  authorizedGroup,
  idempotent,
  mutateGroup,
  recordActivity,
} from "../groups/groups.repository.js";
export const inviteSchema = z
  .object({ email, memberId: id.optional() })
  .strict();
export const acceptSchema = z
  .object({ token: z.string().regex(/^[A-Za-z0-9_-]{43}$/) })
  .strict();
export const invitationQuery = pagination
  .extend({
    status: z.enum(["pending", "accepted", "revoked", "expired"]).optional(),
  })
  .strict();
export function invitationService(db: Database) {
  return {
    async list(
      user: User,
      groupId: string,
      query: z.infer<typeof invitationQuery>,
    ) {
      managerOf(await authorizedGroup(db, groupId, user), user);
      const now = new Date();
      const filter = {
        groupId,
        ...(query.status === "expired"
          ? { status: "pending" as const, expiresAt: { $lte: now } }
          : query.status === "pending"
            ? { status: "pending" as const, expiresAt: { $gt: now } }
            : query.status
              ? { status: query.status }
              : {}),
      };
      const result = await page(
        db,
        db.invitations,
        filter,
        { createdAt: -1, _id: 1 },
        { limit: query.limit, offset: query.offset },
      );
      return {
        ...result,
        items: result.items.map(({ tokenHash: _secret, ...item }) => ({
          ...item,
          status:
            item.status === "pending" && item.expiresAt <= now
              ? "expired"
              : item.status,
        })),
      };
    },
    async revoke(
      user: User,
      groupId: string,
      invitationId: string,
      key: string,
    ) {
      managerOf(await authorizedGroup(db, groupId, user), user);
      return mutateGroup(
        db,
        user,
        groupId,
        key,
        `groups:${groupId}:invitations:${invitationId}:revoke`,
        {},
        async (group, session) => {
          managerOf(group, user);
          const invitation = await db.invitations.findOne(
            { _id: invitationId, groupId },
            { session },
          );
          ensure(
            invitation,
            404,
            "INVITATION_NOT_FOUND",
            "Không tìm thấy lời mời.",
          );
          ensure(
            invitation.status === "pending",
            409,
            "INVITATION_RESOLVED",
            "Lời mời đã được xử lý.",
          );
          await db.invitations.updateOne(
            { _id: invitationId, groupId },
            { $set: { status: "revoked" } },
            { session },
          );
          await recordActivity(
            db,
            session,
            groupId,
            user,
            "invitation.revoked",
            invitationId,
          );
          return {
            id: invitationId,
            status: "revoked",
            ledgerVersion: group.ledgerVersion,
          };
        },
      );
    },
    async create(
      user: User,
      groupId: string,
      key: string,
      input: z.infer<typeof inviteSchema>,
    ) {
      managerOf(await authorizedGroup(db, groupId, user), user);
      return mutateGroup(
        db,
        user,
        groupId,
        key,
        `groups:${groupId}:invite`,
        input,
        async (group, session) => {
          managerOf(group, user);
          ensure(
            !group.members.some((m) => m.email === input.email),
            409,
            "ALREADY_MEMBER",
            "Email này đã là thành viên.",
          );
          if (input.memberId)
            ensure(
              group.members.some((m) => m.id === input.memberId && !m.userId),
              409,
              "MEMBER_UNAVAILABLE",
              "Thành viên đã liên kết tài khoản hoặc không tồn tại.",
            );
          const now = new Date();
          // A reissued invite revokes older pending tokens for that email or placeholder.
          await db.invitations.updateMany(
            {
              groupId,
              status: "pending",
              $or: [
                { email: input.email },
                ...(input.memberId ? [{ memberId: input.memberId }] : []),
              ],
            },
            { $set: { status: "revoked" } },
            { session },
          );
          const inviteToken = token();
          const invitation = {
            _id: randomUUID(),
            groupId,
            ...input,
            tokenHash: hash(inviteToken),
            expiresAt: new Date(now.getTime() + 7 * 86400000),
            status: "pending" as const,
            createdBy: user._id,
            createdAt: now,
          };
          await db.invitations.insertOne(invitation, { session });
          await recordActivity(
            db,
            session,
            groupId,
            user,
            "invitation.created",
            invitation._id,
            { email: input.email },
          );
          // Explicitly share this token with the invited email owner; never exposes it in group reads.
          return {
            id: invitation._id,
            email: input.email,
            token: inviteToken,
            expiresAt: invitation.expiresAt,
          };
        },
      );
    },
    async accept(user: User, key: string, inviteToken: string) {
      return idempotent(
        db,
        user,
        key,
        "invitations:accept",
        { token: inviteToken },
        async (session) => {
          const invitation = await db.invitations.findOne(
            {
              tokenHash: hash(inviteToken),
              status: "pending",
              expiresAt: { $gt: new Date() },
              email: user.email,
            },
            { session },
          );
          ensure(
            invitation,
            404,
            "INVITATION_NOT_FOUND",
            "Lời mời không hợp lệ, hết hạn hoặc dành cho email khác.",
          );
          const group = await db.groups.findOne(
            { _id: invitation.groupId },
            { session },
          );
          ensure(group, 404, "GROUP_NOT_FOUND", "Không tìm thấy nhóm.");
          ensure(!group.archived, 409, "GROUP_ARCHIVED", "Nhóm đã lưu trữ.");
          ensure(
            !invitation.memberId ||
              group.members.some(
                (m) => m.id === invitation.memberId && !m.inactive,
              ),
            409,
            "INACTIVE_MEMBER",
            "Thành viên đã ngừng hoạt động.",
          );
          ensure(
            !group.members.some((m) => m.userId === user._id),
            409,
            "ALREADY_MEMBER",
            "Bạn đã là thành viên.",
          );
          let members = group.members;
          let memberId = invitation.memberId;
          if (memberId) {
            ensure(
              members.some((m) => m.id === memberId && !m.userId),
              409,
              "MEMBER_UNAVAILABLE",
              "Thành viên đã liên kết tài khoản.",
            );
            members = members.map((m) =>
              m.id === memberId
                ? { ...m, userId: user._id, email: user.email }
                : m,
            );
          } else {
            ensure(
              members.length < 100,
              409,
              "MEMBER_LIMIT",
              "Nhóm hỗ trợ tối đa 100 thành viên.",
            );
            memberId = randomUUID();
            members = [
              ...members,
              {
                id: memberId,
                userId: user._id,
                name: user.name,
                email: user.email,
                role: "member",
              },
            ];
          }
          await db.groups.updateOne(
            { _id: group._id },
            { $set: { members, updatedAt: new Date() }, $inc: { revision: 1 } },
            { session },
          );
          const ledgerVersion = await bumpLedger(db, group, session);
          await db.invitations.updateOne(
            { _id: invitation._id },
            {
              $set: {
                status: "accepted",
                acceptedBy: user._id,
                acceptedAt: new Date(),
              },
            },
            { session },
          );
          await recordActivity(
            db,
            session,
            group._id,
            user,
            "invitation.accepted",
            invitation._id,
          );
          return { groupId: group._id, memberId, ledgerVersion };
        },
      );
    },
  };
}
