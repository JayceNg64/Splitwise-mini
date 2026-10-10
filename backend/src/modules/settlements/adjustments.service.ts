import { randomUUID } from "node:crypto";
import type { Database } from "../../database/client.js";
import type { User } from "../../database/types.js";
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
export function adjustmentService(db: Database) {
  return async (
    user: User,
    groupId: string,
    settlementId: string,
    key: string,
    input: {
      action: "cancel" | "request" | "approve" | "reject" | "withdraw";
      reason?: string;
      adjustmentId?: string;
      expectedVersion: number;
    },
  ) =>
    mutateGroup(
      db,
      user,
      groupId,
      key,
      `groups:${groupId}:settlements:${settlementId}:adjust`,
      input,
      async (group, session) => {
        checkVersion(group, input.expectedVersion);
        const old = await db.settlements.findOne(
          { _id: settlementId, groupId },
          { session },
        );
        ensure(old, 404, "SETTLEMENT_NOT_FOUND", "Không tìm thấy hoàn trả.");
        const actor = memberOf(group, user).id;
        ensure(
          actor === old.from || actor === old.to,
          403,
          "FORBIDDEN",
          "Chỉ hai bên của giao dịch được xử lý.",
        );
        if (input.action !== "approve")
          ensure(input.reason?.trim(), 400, "REASON_REQUIRED", "Nhập lý do.");
        const next = structuredClone(old);
        if (input.action === "cancel") {
          ensure(
            actor === old.from && old.status === "pending",
            409,
            "INVALID_STATE",
            "Chỉ người gửi được hủy khoản đang chờ.",
          );
          next.status = "canceled";
          next.reason = input.reason;
          next.resolvedBy = user._id;
          next.resolvedAt = new Date();
        } else {
          ensure(
            old.status === "confirmed" && !old.adjusted,
            409,
            "INVALID_STATE",
            "Giao dịch không còn đủ điều kiện điều chỉnh.",
          );
          if (input.action === "request") {
            ensure(
              old.adjustment?.status !== "pending",
              409,
              "ADJUSTMENT_PENDING",
              "Đang có yêu cầu điều chỉnh.",
            );
            next.adjustment = {
              id: randomUUID(),
              requestedBy: actor,
              reason: input.reason!,
              status: "pending",
              at: new Date(),
            };
          } else {
            ensure(
              old.adjustment?.status === "pending" &&
                old.adjustment.id === input.adjustmentId,
              409,
              "STALE_ADJUSTMENT",
              "Yêu cầu đã thay đổi hoặc được xử lý.",
            );
            ensure(
              input.action === "withdraw"
                ? actor === old.adjustment.requestedBy
                : actor !== old.adjustment.requestedBy,
              403,
              "FORBIDDEN",
              "Phải đúng bên còn lại chấp thuận/từ chối; người yêu cầu chỉ được rút.",
            );
            next.adjustment = {
              ...old.adjustment,
              status:
                input.action === "approve"
                  ? "approved"
                  : input.action === "reject"
                    ? "rejected"
                    : "withdrawn",
              resolvedBy: actor,
              resolvedAt: new Date(),
              resolutionReason: input.reason,
            };
            if (input.action === "approve") next.adjusted = true;
          }
        }
        if (next.adjusted) {
          const ledger = await readLedger(db, group, session);
          balancesOf(
            group,
            ledger.expenses,
            ledger.settlements.map((s) => (s._id === settlementId ? next : s)),
          );
        }
        await db.settlements.replaceOne({ _id: settlementId, groupId }, next, {
          session,
        });
        const ledgerVersion = next.adjusted
          ? await bumpLedger(db, group, session)
          : group.ledgerVersion;
        await recordActivity(
          db,
          session,
          groupId,
          user,
          `settlement.${input.action}`,
          settlementId,
          { before: old, after: next },
        );
        return { settlement: publicDoc(next), ledgerVersion };
      },
    );
}
