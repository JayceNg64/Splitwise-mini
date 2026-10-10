import type { Database } from "../../database/client.js";
import type { User } from "../../database/types.js";
import { ensure } from "../../shared/errors.js";
import { managerOf, memberOf } from "../../shared/permissions.js";
import { balancesOf } from "../../shared/settlement-core.js";
import {
  bumpLedger,
  checkVersion,
  mutateGroup,
  readLedger,
  recordActivity,
} from "./groups.repository.js";
export function lifecycleService(db: Database) {
  return async (
    user: User,
    groupId: string,
    key: string,
    input: {
      action:
        | "archive"
        | "reopen"
        | "deactivate"
        | "reactivate"
        | "transfer"
        | "rename";
      memberId?: string;
      name?: string;
      expectedVersion: number;
      reason: string;
      acknowledgeBalance?: boolean;
    },
  ) =>
    mutateGroup(
      db,
      user,
      groupId,
      key,
      `groups:${groupId}:${input.action}`,
      input,
      async (group, session) => {
        managerOf(group, user);
        checkVersion(group, input.expectedVersion);
        const ledger = await readLedger(db, group, session);
        const pendingExpenses = ledger.expenses.filter(
          (e) => e.proposal?.status === "pending",
        );
        const pendingSettlements = ledger.settlements.filter(
          (s) => s.status === "pending" || s.adjustment?.status === "pending",
        );
        const balances = balancesOf(group, ledger.expenses, ledger.settlements);
        if (input.action === "archive" || input.action === "reopen") {
          ensure(
            input.action === "archive" ? !group.archived : group.archived,
            409,
            "INVALID_STATE",
            "Trạng thái nhóm đã thay đổi.",
          );
          if (input.action === "archive") {
            ensure(
              !pendingExpenses.length && !pendingSettlements.length,
              409,
              "PENDING_REQUESTS",
              "Còn khoản chi, hoàn trả hoặc điều chỉnh đang chờ.",
            );
            ensure(
              !balances.some((b) => b.balanceMinor !== 0) ||
                input.acknowledgeBalance,
              409,
              "UNSETTLED_GROUP",
              "Nhóm chưa cân bằng. Cần xác nhận chủ ý lưu trữ.",
            );
          }
          await db.groups.updateOne(
            { _id: groupId },
            { $set: { archived: input.action === "archive" } },
            { session },
          );
        } else {
          const member = group.members.find((m) => m.id === input.memberId);
          ensure(member, 404, "MEMBER_NOT_FOUND", "Không tìm thấy thành viên.");
          if (input.action === "transfer") {
            const owner = memberOf(group, user);
            ensure(
              owner.role === "owner" &&
                member.id !== owner.id &&
                member.userId &&
                !member.inactive,
              403,
              "FORBIDDEN",
              "Chủ nhóm chỉ chuyển quyền cho thành viên đang hoạt động đã nhận lời mời.",
            );
            await db.groups.updateOne(
              { _id: groupId },
              {
                $set: {
                  members: group.members.map((m) =>
                    m.id === member.id
                      ? { ...m, role: "owner" as const }
                      : m.id === owner.id
                        ? { ...m, role: "admin" as const }
                        : m,
                  ),
                },
              },
              { session },
            );
          } else if (input.action === "rename") {
            ensure(
              input.name?.trim(),
              400,
              "INVALID_NAME",
              "Nhập tên thành viên.",
            );
            await db.groups.updateOne(
              { _id: groupId, "members.id": member.id },
              { $set: { "members.$.name": input.name } },
              { session },
            );
          } else {
            if (input.action === "deactivate") {
              ensure(
                member.role !== "owner",
                409,
                "LAST_OWNER",
                "Chuyển quyền chủ nhóm trước khi ngừng hoạt động.",
              );
              ensure(
                balances.find((b) => b.memberId === member.id)?.balanceMinor ===
                  0,
                409,
                "UNSETTLED_MEMBER",
                "Thành viên còn công nợ.",
              );
              ensure(
                !pendingSettlements.some(
                  (s) => s.from === member.id || s.to === member.id,
                ) &&
                  !pendingExpenses.some((e) =>
                    [
                      ...e.payers,
                      ...e.shares,
                      ...e.proposal!.data.payers,
                      ...e.proposal!.data.shares,
                    ].some((p) => p.memberId === member.id),
                  ),
                409,
                "PENDING_REQUESTS",
                "Thành viên có yêu cầu đang chờ.",
              );
            }
            await db.groups.updateOne(
              { _id: groupId, "members.id": member.id },
              { $set: { "members.$.inactive": input.action === "deactivate" } },
              { session },
            );
            if (input.action === "deactivate")
              await db.invitations.updateMany(
                { groupId, memberId: member.id, status: "pending" },
                { $set: { status: "revoked" } },
                { session },
              );
          }
        }
        const ledgerVersion = await bumpLedger(db, group, session);
        await recordActivity(
          db,
          session,
          groupId,
          user,
          `group.${input.action}`,
          input.memberId ?? groupId,
          input,
        );
        return { id: groupId, ledgerVersion };
      },
    );
}
