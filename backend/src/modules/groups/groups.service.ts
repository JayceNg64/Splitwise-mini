import { balancesOf } from "../../shared/settlement-core.js";
import { randomUUID } from "node:crypto";
import type { z } from "zod";
import type { Database } from "../../database/client.js";
import type { Group, User } from "../../database/types.js";
import { ensure } from "../../shared/errors.js";
import { managerOf, memberOf } from "../../shared/permissions.js";
import { publicDoc } from "../../shared/serialize.js";
import {
  bumpLedger,
  checkVersion,
  idempotent,
  mutateGroup,
  recordActivity,
  readLedger,
} from "./groups.repository.js";
import type { createGroupSchema, updateGroupSchema } from "./groups.schema.js";

export function groupService(db: Database) {
  return {
    async create(
      user: User,
      key: string,
      input: z.infer<typeof createGroupSchema>,
    ) {
      return idempotent(
        db,
        user,
        key,
        "groups:create",
        input,
        async (session) => {
          const now = new Date();
          const group: Group = {
            _id: randomUUID(),
            name: input.name,
            kind: input.kind,
            description: input.description,
            archived: false,
            currency: input.currency,
            members: [
              {
                id: randomUUID(),
                userId: user._id,
                name: user.name,
                email: user.guest ? "" : user.email,
                role: "owner",
              },
              ...input.members.map((m) => ({
                id: randomUUID(),
                name: m.name,
                email: "",
                role: "member" as const,
              })),
            ],
            ledgerVersion: 1,
            revision: 1,
            createdAt: now,
            updatedAt: now,
          };
          await db.groups.insertOne(group, { session });
          await recordActivity(
            db,
            session,
            group._id,
            user,
            "group.created",
            group._id,
          );
          return publicDoc(group);
        },
      );
    },
    async update(
      user: User,
      groupId: string,
      key: string,
      input: z.infer<typeof updateGroupSchema>,
    ) {
      return mutateGroup(
        db,
        user,
        groupId,
        key,
        `groups:${groupId}:update`,
        input,
        async (group, session) => {
          managerOf(group, user);
          checkVersion(group, input.expectedVersion);
          const { expectedVersion: _version, ...changes } = input;
          await db.groups.updateOne(
            { _id: groupId },
            { $set: changes },
            { session },
          );
          await recordActivity(
            db,
            session,
            groupId,
            user,
            "group.updated",
            groupId,
            input,
          );
          return {
            id: groupId,
            ...changes,
            ledgerVersion: await bumpLedger(db, group, session),
          };
        },
      );
    },
    async addMember(
      user: User,
      groupId: string,
      key: string,
      input: { name: string },
    ) {
      return mutateGroup(
        db,
        user,
        groupId,
        key,
        `groups:${groupId}:members:add`,
        input,
        async (group, session) => {
          managerOf(group, user);
          ensure(
            group.members.length < 100,
            409,
            "MEMBER_LIMIT",
            "Nhóm hỗ trợ tối đa 100 thành viên.",
          );
          const member = {
            id: randomUUID(),
            name: input.name,
            email: "",
            role: "member" as const,
          };
          await db.groups.updateOne(
            { _id: groupId },
            { $push: { members: member } },
            { session },
          );
          const ledgerVersion = await bumpLedger(db, group, session);
          await recordActivity(
            db,
            session,
            groupId,
            user,
            "member.added",
            member.id,
          );
          return { member, ledgerVersion };
        },
      );
    },
    async changeRole(
      user: User,
      groupId: string,
      memberId: string,
      key: string,
      input: { role: "admin" | "member" | "viewer"; expectedVersion: number },
    ) {
      return mutateGroup(
        db,
        user,
        groupId,
        key,
        `groups:${groupId}:members:${memberId}:role`,
        input,
        async (group, session) => {
          ensure(
            memberOf(group, user).role === "owner",
            403,
            "FORBIDDEN",
            "Chỉ chủ nhóm được đổi vai trò.",
          );
          checkVersion(group, input.expectedVersion);
          const member = group.members.find((m) => m.id === memberId);
          ensure(member, 404, "MEMBER_NOT_FOUND", "Không tìm thấy thành viên.");
          ensure(
            member.role !== "owner",
            409,
            "OWNER_ROLE",
            "Không thay đổi vai trò chủ nhóm.",
          );
          ensure(
            member.userId,
            409,
            "UNLINKED_MEMBER",
            "Thành viên cần nhận lời mời trước khi được phân quyền.",
          );
          if (input.role === "viewer") {
            const ledger = await readLedger(db, group, session);
            const pending =
              ledger.settlements.some(
                (s) =>
                  (s.status === "pending" ||
                    s.adjustment?.status === "pending") &&
                  (s.from === memberId || s.to === memberId),
              ) ||
              ledger.expenses.some(
                (e) =>
                  e.proposal?.status === "pending" &&
                  [
                    ...e.payers,
                    ...e.shares,
                    ...e.proposal.data.payers,
                    ...e.proposal.data.shares,
                  ].some((p) => p.memberId === memberId),
              );
            ensure(
              !pending &&
                balancesOf(group, ledger.expenses, ledger.settlements).find(
                  (b) => b.memberId === memberId,
                )?.balanceMinor === 0,
              409,
              "MEMBER_HAS_OBLIGATIONS",
              "Xử lý công nợ và các yêu cầu chờ trước khi chuyển sang chỉ xem.",
            );
          }
          await db.groups.updateOne(
            { _id: groupId, "members.id": memberId },
            { $set: { "members.$.role": input.role } },
            { session },
          );
          await recordActivity(
            db,
            session,
            groupId,
            user,
            "member.role_changed",
            memberId,
            { role: input.role },
          );
          return {
            member: { ...member, role: input.role },
            ledgerVersion: await bumpLedger(db, group, session),
          };
        },
      );
    },
  };
}
