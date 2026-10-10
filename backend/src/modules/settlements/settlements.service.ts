import { randomUUID } from "node:crypto";
import type { z } from "zod";
import type { Database } from "../../database/client.js";
import type { Settlement, User } from "../../database/types.js";
import { ensure } from "../../shared/errors.js";
import { memberOf } from "../../shared/permissions.js";
import { publicDoc } from "../../shared/serialize.js";
import { balancesOf } from "../../shared/settlement-core.js";
import {
  bumpLedger,
  checkVersion,
  mutateGroup,
  readLedger,
  recordActivity,
} from "../groups/groups.repository.js";
import type { settlementSchema } from "./settlements.schema.js";
export function settlementService(db: Database) {
  return {
    async create(
      user: User,
      groupId: string,
      key: string,
      input: z.infer<typeof settlementSchema>,
    ) {
      return mutateGroup(
        db,
        user,
        groupId,
        key,
        `groups:${groupId}:settlements:create`,
        input,
        async (group, session) => {
          checkVersion(group, input.ledgerVersion);
          ensure(
            memberOf(group, user).id === input.from,
            403,
            "FORBIDDEN",
            "Chỉ người gửi được khai báo khoản hoàn trả của mình.",
          );
          ensure(
            input.from !== input.to &&
              group.members.some(
                (m) => m.id === input.to && m.userId && !m.inactive,
              ),
            400,
            "INVALID_RECIPIENT",
            "Người nhận phải là thành viên khác đã liên kết tài khoản để xác nhận.",
          );
          ensure(
            input.acknowledgeDuplicate ||
              !(await db.settlements.findOne(
                {
                  groupId,
                  from: input.from,
                  to: input.to,
                  amountMinor: input.amountMinor,
                  date: input.date,
                  status: "pending",
                },
                { session },
              )),
            409,
            "PENDING_SETTLEMENT",
            "Có khai báo cùng người nhận, số tiền và ngày đang chờ. Xác nhận đây là lần chuyển khác trước khi gửi tiếp.",
          );
          if (input.attachmentId)
            ensure(
              await db.attachments.findOne(
                { _id: input.attachmentId, groupId, createdBy: user._id },
                { session, projection: { data: 0 } },
              ),
              400,
              "INVALID_ATTACHMENT",
              "Ảnh đính kèm không hợp lệ.",
            );
          const settlement: Settlement = {
            _id: randomUUID(),
            groupId,
            ...input,
            status: "pending",
            createdBy: user._id,
            createdAt: new Date(),
          };
          const ledger = await readLedger(db, group, session);
          const senderBalance = balancesOf(
            group,
            ledger.expenses,
            ledger.settlements,
          ).find((b) => b.memberId === input.from)!.balanceMinor;
          ensure(
            input.amountMinor <= Math.max(0, -senderBalance) ||
              input.acknowledgeOverpayment,
            409,
            "OVERPAYMENT_ACK_REQUIRED",
            "Số tiền vượt số dư đang nợ. Hãy xác nhận cảnh báo trả vượt trước khi gửi.",
          );
          balancesOf(group, ledger.expenses, [
            ...ledger.settlements,
            { ...settlement, status: "confirmed" },
          ]);
          await db.settlements.insertOne(settlement, { session });
          await recordActivity(
            db,
            session,
            groupId,
            user,
            "settlement.created",
            settlement._id,
            { from: input.from, to: input.to, amountMinor: input.amountMinor },
          );
          return {
            settlement: publicDoc(settlement),
            ledgerVersion: group.ledgerVersion,
          };
        },
      );
    },
    async resolve(
      user: User,
      groupId: string,
      settlementId: string,
      key: string,
      input: {
        status: "confirmed" | "rejected";
        reviewedVersion?: number;
        reason?: string;
      },
    ) {
      return mutateGroup(
        db,
        user,
        groupId,
        key,
        `groups:${groupId}:settlements:${settlementId}:${input.status}`,
        input,
        async (group, session) => {
          const settlement = await db.settlements.findOne(
            { _id: settlementId, groupId },
            { session },
          );
          ensure(
            settlement,
            404,
            "SETTLEMENT_NOT_FOUND",
            "Không tìm thấy khoản hoàn trả.",
          );
          ensure(
            memberOf(group, user).id === settlement.to,
            403,
            "FORBIDDEN",
            "Chỉ người nhận được xác nhận hoặc từ chối.",
          );
          ensure(
            settlement.status === "pending",
            409,
            "ALREADY_RESOLVED",
            "Khoản hoàn trả đã được xử lý.",
          );
          if (input.status === "confirmed")
            checkVersion(group, input.reviewedVersion!);
          const update = {
            status: input.status,
            resolvedBy: user._id,
            resolvedAt: new Date(),
            ...(input.reviewedVersion
              ? { reviewedVersion: input.reviewedVersion }
              : {}),
            ...(input.reason ? { reason: input.reason } : {}),
          };
          const ledger = await readLedger(db, group, session);
          balancesOf(
            group,
            ledger.expenses,
            ledger.settlements.map((s) =>
              s._id === settlementId ? { ...s, ...update } : s,
            ),
          );
          await db.settlements.updateOne(
            { _id: settlementId, groupId, status: "pending" },
            { $set: update },
            { session },
          );
          const ledgerVersion =
            input.status === "confirmed"
              ? await bumpLedger(db, group, session)
              : group.ledgerVersion;
          await recordActivity(
            db,
            session,
            groupId,
            user,
            `settlement.${input.status}`,
            settlementId,
            update,
          );
          return {
            settlement: publicDoc({ ...settlement, ...update }),
            ledgerVersion,
          };
        },
      );
    },
  };
}
