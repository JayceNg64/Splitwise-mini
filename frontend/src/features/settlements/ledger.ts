import {
  calculateBalances,
  suggestSettlements,
  splitEqual,
  splitWeighted,
} from "../../../../src/settlement.mjs";
import type { Group, Expense, Settlement } from "../groups/types";
export { splitEqual, splitWeighted };
export const balancesOf = (group: Group) =>
  calculateBalances({
    memberIds: group.members.map((m) => m.id),
    expenses: group.expenses.filter((e) => !e.canceled && e.effective !== false),
    settlements: group.settlements.filter(s=>s.status === "confirmed" && !s.adjusted).map(s=>({...s,status:"confirmed" as const})),
  }) as { memberId: string; balanceMinor: number }[];
export const planOf = (group: Group, collectorId?: string) =>
  suggestSettlements(
    balancesOf(group),
    collectorId
      ? { mode: "collector", collectorId }
      : { mode: "min-transfers" },
  );
export function saveExpense(group: Group, expense: Expense): Group {
  if (!expense.title.trim()) throw new Error("Vui lòng nhập tên khoản chi.");
  const existing = group.expenses.find((e) => e.id === expense.id);
  if (existing?.canceled)
    throw new Error("Khoản chi đã hủy không thể chỉnh sửa.");
  const next = {
    ...group,
    version: group.version + 1,
    expenses: existing
      ? group.expenses.map((e) => (e.id === expense.id ? expense : e))
      : [expense, ...group.expenses],
    activity: [
      `${existing ? "Chỉnh sửa" : "Thêm"} khoản chi: ${expense.title}`,
      ...group.activity,
    ],
  };
  balancesOf(next);
  return next;
}
export function cancelExpense(group: Group, id: string): Group {
  const expense = group.expenses.find((e) => e.id === id);
  if (!expense || expense.canceled)
    throw new Error("Khoản chi không còn hoạt động.");
  const next = {
    ...group,
    version: group.version + 1,
    expenses: group.expenses.map((e) =>
      e.id === id
        ? { ...e, canceled: true, history: ["Đã hủy khoản chi", ...e.history] }
        : e,
    ),
    activity: [`Hủy khoản chi: ${expense.title}`, ...group.activity],
  };
  balancesOf(next);
  return next;
}
export function recordSettlement(group: Group, settlement: Settlement): Group {
  if (settlement.ledgerVersion !== group.version)
    throw new Error("Sổ đã thay đổi. Vui lòng tải lại gợi ý.");
  if (group.settlements.some((s) => s.id === settlement.id))
    throw new Error("Giao dịch đã được ghi nhận.");
  if (
    group.settlements.some(
      (s) => s.status === "pending" && s.from === settlement.from,
    )
  )
    throw new Error(
      "Người gửi còn giao dịch chờ. Hãy xử lý trước để tránh trả trùng.",
    );
  const next = {
    ...group,
    settlements: [
      { ...settlement, status: "pending" as const },
      ...group.settlements,
    ],
    activity: [`Khai báo hoàn trả ${settlement.id}`, ...group.activity],
  };
  balancesOf({
    ...next,
    settlements: next.settlements.map((s) =>
      s.id === settlement.id ? { ...s, status: "confirmed" } : s,
    ),
  });
  return next;
}
export function resolveSettlement(
  group: Group,
  id: string,
  actorId: string,
  status: "confirmed" | "rejected",
  reason = "",
  reviewedVersion?: number,
): Group {
  const settlement = group.settlements.find((s) => s.id === id);
  if (!settlement || settlement.status !== "pending")
    throw new Error("Giao dịch đã được xử lý hoặc không tồn tại.");
  if (settlement.to !== actorId)
    throw new Error("Chỉ người nhận được xác nhận giao dịch này.");
  if (status === "rejected" && !reason.trim())
    throw new Error("Vui lòng chọn lý do từ chối.");
  if (
    status === "confirmed" &&
    settlement.ledgerVersion !== group.version &&
    reviewedVersion !== group.version
  )
    throw new Error(
      "Sổ đã thay đổi; hãy kiểm tra lại giao dịch trước khi xác nhận.",
    );
  const next = {
    ...group,
    version: group.version + (status === "confirmed" ? 1 : 0),
    settlements: group.settlements.map((s) =>
      s.id === id ? { ...s, status, reason } : s,
    ),
    activity: [
      `${status === "confirmed" ? "Xác nhận" : "Từ chối"} hoàn trả ${id}`,
      ...group.activity,
    ],
  };
  balancesOf(next);
  return next;
}
