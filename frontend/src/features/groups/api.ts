import type { Expense, Group, Member, Settlement } from "./types";
import { allPages, api } from "../../shared/lib/api";
export type User = { id: string; name: string; email: string; guest?: boolean };
export type Activity = {
  id: string;
  action: string;
  at: string;
  entityId: string;
  actorId?: string;
  details?: Record<string, unknown>;
};
export type ApiExpense = Omit<Expense, "weights" | "history"> & {
  weights?: { memberId: string; weight: number }[];
};
export type Ledger = {
  group: {
    id: string;
    name: string;
    kind: string;
    currency: "VND";
    members: Member[];
    ledgerVersion: number;
  };
  expenses: ApiExpense[];
  settlements: Settlement[];
  ledgerVersion: number;
};
const labels: Record<string, string> = {
  "settlement.request": "Yêu cầu điều chỉnh hoàn trả",
  "settlement.approve": "Chấp thuận điều chỉnh hoàn trả",
  "settlement.reject": "Từ chối điều chỉnh hoàn trả",
  "settlement.withdraw": "Rút điều chỉnh hoàn trả",
  "settlement.cancel": "Hủy khai báo hoàn trả",
  "expense.proposed": "Đề xuất khoản chi",
  "expense.cancel_proposed": "Đề xuất hủy khoản chi",
  "expense.proposal_approve": "Chấp thuận khoản chi",
  "expense.proposal_reject": "Từ chối khoản chi",
  "expense.proposal_withdraw": "Rút đề xuất khoản chi",
  "group.archive": "Lưu trữ nhóm",
  "group.reopen": "Mở lại nhóm",
  "group.rename": "Đổi tên thành viên",
  "group.transfer": "Chuyển quyền chủ nhóm",
  "group.deactivate": "Ngừng hoạt động thành viên",
  "group.reactivate": "Kích hoạt lại thành viên",
  "settlement.adjustment_requested": "Yêu cầu điều chỉnh hoàn trả",
  "settlement.adjustment_approved": "Đồng ý điều chỉnh hoàn trả",
  "settlement.adjustment_rejected": "Từ chối điều chỉnh hoàn trả",
  "settlement.adjustment_withdrawn": "Rút điều chỉnh hoàn trả",
  "settlement.canceled": "Hủy khai báo hoàn trả",
  "access.created": "Tạo liên kết truy cập",
  "access.claimed": "Nhận quyền truy cập",
  "access.revoked": "Thu hồi liên kết truy cập",
  "group.created": "Tạo nhóm",
  "group.updated": "Cập nhật nhóm",
  "member.added": "Thêm thành viên",
  "member.role_changed": "Đổi vai trò",
  "expense.created": "Thêm khoản chi",
  "expense.updated": "Sửa khoản chi",
  "expense.canceled": "Hủy khoản chi",
  "settlement.created": "Khai báo hoàn trả",
  "settlement.confirmed": "Xác nhận hoàn trả",
  "settlement.rejected": "Từ chối hoàn trả",
  "invitation.created": "Tạo lời mời",
  "invitation.accepted": "Nhận lời mời",
  "invitation.revoked": "Thu hồi lời mời",
};
export const activityLabel = (entry: Activity) =>
  `${new Date(entry.at).toLocaleString("vi-VN")} · ${labels[entry.action] ?? entry.action}`;
export const mapExpense = (
  e: ApiExpense,
  activity: Activity[] = [],
): Expense => ({
  ...e,
  weights: e.weights
    ? Object.fromEntries(e.weights.map((w) => [w.memberId, w.weight]))
    : undefined,
  history: activity.filter((a) => a.entityId === e.id).map(activityLabel),
});
export async function fetchGroup(id: string): Promise<Group> {
  const [ledger, activity] = await Promise.all([
    api<Ledger>(`/groups/${id}/ledger`),
    allPages<Activity>(`/groups/${id}/activity`),
  ]);
  return {
    ...ledger.group,
    version: ledger.ledgerVersion,
    expenses: ledger.expenses
      .map((e) => mapExpense(e, activity))
      .sort((a, b) => b.date.localeCompare(a.date)),
    settlements: ledger.settlements.sort((a, b) =>
      b.date.localeCompare(a.date),
    ),
    activity: activity.map(activityLabel),
    activityEntries: activity,
  };
}
