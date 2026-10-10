import { ActivityLog } from "../features/groups/ActivityLog";
import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useApp } from "../app/providers";
import {
  Avatar,
  Badge,
  Button,
  Card,
  ErrorText,
  Field,
  Icon,
  Notice,
  PageTitle,
} from "../shared/ui";
import { money, dateLabel } from "../shared/lib/money";

import { categoryIcon } from "../features/expenses/ExpenseList";
export function ExpenseDetailPage() {
  const { group, cancelExpense, decideExpense, setNotice, user, state } =
    useApp();
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const { expenseId } = useParams();
  const expense = group.expenses.find((e) => e.id === expenseId);
  const [confirm, setConfirm] = useState(false);
  const [error, setError] = useState("");
  if (!expense) return <Card>Không tìm thấy khoản chi.</Card>;
  const actor = group.members.find((m) => m.id === state.actorId);
  const canEdit =
    expense.createdBy === user?.id &&
    actor?.role !== "viewer" &&
    !group.archived;
  return (
    <>
      <PageTitle
        title={expense.title}
        subtitle={`Khoản chi #${expense.id} · ${dateLabel(expense.date)}`}
      >
        <Button
          variant="danger"
          icon="Trash2"
          disabled={expense.canceled || !canEdit || busy}
          onClick={() => setConfirm(true)}
        >
          Hủy khoản chi
        </Button>
        {!expense.canceled &&
          canEdit &&
          expense.proposal?.status !== "pending" && (
            <Link
              className="button"
              to={`/groups/${group.id}/expenses/${expense.id}/edit`}
            >
              <Icon name="Pencil" />
              Chỉnh sửa
            </Link>
          )}
      </PageTitle>
      <Notice
        title={
          expense.canceled
            ? "Khoản chi đã hủy"
            : "Chỉnh sửa sẽ tạo phiên bản sổ mới"
        }
        tone="amber"
        icon="TriangleAlert"
      >
        Mọi thay đổi số tiền, người trả hoặc cách chia sẽ làm các gợi ý hoàn trả
        cũ hết hiệu lực.
      </Notice>
      <ErrorText message={error} />
      {expense.proposal && (
        <Card
          title={
            expense.proposal.status === "pending"
              ? "Đề xuất chờ xác nhận"
              : "Trạng thái đề xuất"
          }
        >
          <p>
            {
              {
                create: "Tạo khoản chi",
                edit: "Sửa khoản chi",
                cancel: "Hủy khoản chi",
              }[expense.proposal.kind]
            }{" "}
            · phiên bản {expense.proposal.revision} ·{" "}
            {
              {
                pending: "Chờ xác nhận",
                approved: "Đã chấp thuận",
                rejected: "Đã từ chối",
                withdrawn: "Đã rút",
              }[expense.proposal.status]
            }
          </p>
          <p>Lý do: {expense.proposal.reason}</p>
          <p>{expense.proposal.rejectionReason}</p>
          <p>
            {expense.effective === false
              ? "Khoản chi chưa có hiệu lực, chưa tính vào công nợ."
              : "Sổ giữ tác động bản có hiệu lực cho đến khi đủ chấp thuận."}
          </p>
          <p>
            Đề xuất: {expense.proposal.data.title} ·{" "}
            {money(expense.proposal.data.amountMinor)}
          </p>
          <p>
            Người trả:{" "}
            {expense.proposal.data.payers
              .map(
                (p) =>
                  `${group.members.find((m) => m.id === p.memberId)?.name}: ${money(p.amountMinor)}`,
              )
              .join("; ")}
          </p>
          <p>
            Phần chịu chi:{" "}
            {expense.proposal.data.shares
              .map(
                (p) =>
                  `${group.members.find((m) => m.id === p.memberId)?.name}: ${money(p.amountMinor)}`,
              )
              .join("; ")}
          </p>
          <ul>
            {expense.proposal.required.map((id) => (
              <li key={id}>
                {group.members.find((m) => m.id === id)?.name}:{" "}
                {expense.proposal!.approved.includes(id)
                  ? "Đã đồng ý"
                  : "Chưa đồng ý"}
              </li>
            ))}
          </ul>
          {expense.proposal.status === "pending" &&
            !group.archived &&
            actor?.role !== "viewer" && (
              <>
                <Field label="Lý do phản hồi">
                  <input
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                  />
                </Field>
                {(
                  [
                    ...(expense.proposal.required.includes(state.actorId) &&
                    !expense.proposal.approved.includes(state.actorId)
                      ? ["approve", "reject"]
                      : []),
                    ...(canEdit ? ["withdraw"] : []),
                  ] as ("approve" | "reject" | "withdraw")[]
                ).map((decision) => (
                  <Button
                    key={decision}
                    disabled={busy}
                    onClick={async () => {
                      setBusy(true);
                      setError("");
                      try {
                        await decideExpense(
                          expense.id,
                          expense.proposal!.revision,
                          decision,
                          reason,
                        );
                        setNotice("Đã ghi nhận quyết định.");
                      } catch (e) {
                        setError((e as Error).message);
                      } finally {
                        setBusy(false);
                      }
                    }}
                  >
                    {decision === "approve"
                      ? "Xác nhận phần tôi trả"
                      : decision === "reject"
                        ? "Từ chối đề xuất"
                        : "Rút đề xuất"}
                  </Button>
                ))}
              </>
            )}
        </Card>
      )}
      <div className="columns">
        <Card>
          <div className="row between">
            <span className="expense-icon">
              <Icon name={categoryIcon[expense.category]} />
            </span>
            <Badge tone={expense.canceled ? "red" : "green"} icon="CircleCheck">
              {expense.canceled
                ? "ĐÃ HỦY"
                : expense.effective === false
                  ? "CHƯA CÓ HIỆU LỰC"
                  : "ĐANG HOẠT ĐỘNG"}
            </Badge>
          </div>
          <p className="big-amount">{money(expense.amountMinor)}</p>
          <div className="row subtle">
            <Icon name="Calendar" />
            {dateLabel(expense.date)}
            <Icon name="Tag" />
            {expense.category}
          </div>
          <hr className="divider" />
          <h2>Người thanh toán</h2>
          <div className="stack" style={{ margin: "18px 0" }}>
            {expense.payers.map((p) => (
              <div key={p.memberId} className="row soft-row">
                <Avatar
                  member={group.members.find((m) => m.id === p.memberId)!}
                />
                <span className="grow">
                  {group.members.find((m) => m.id === p.memberId)?.name}
                </span>
                <strong className="amount">{money(p.amountMinor)}</strong>
              </div>
            ))}
          </div>
          <h2>Cách chia</h2>
          <p className="subtle" style={{ margin: "8px 0 18px" }}>
            {expense.split === "equal"
              ? "Chia đều"
              : expense.split === "weighted"
                ? "Theo trọng số"
                : "Theo số tiền"}{" "}
            · nhóm con {expense.shares.length}/{group.members.length} thành viên
          </p>
          <div className="mini-values">
            {expense.shares.map((s) => (
              <div key={s.memberId}>
                <p>{group.members.find((m) => m.id === s.memberId)?.name}</p>
                <small>
                  {expense.weights ? `${expense.weights[s.memberId]} · ` : ""}
                  {money(s.amountMinor)}
                </small>
              </div>
            ))}
          </div>
        </Card>
        <Card
          title="Lịch sử thay đổi"
          subtitle="Theo dõi đầy đủ để mọi người cùng kiểm tra."
        >
          {expense.history.map((h, i) => (
            <div className="row" style={{ marginBottom: 20 }} key={i}>
              <Icon name={i === 0 ? "Pencil1" : "CirclePlus"} />
              <p className="subtle">{h}</p>
            </div>
          ))}
          <Notice title="Dấu vết kiểm toán" tone="sand">
            Bản ghi vẫn được giữ lại kể cả khi khoản chi bị hủy.
          </Notice>
        </Card>
      </div>
      <Card title="Chi tiết lịch sử thay đổi">
        <ActivityLog
          entries={(group.activityEntries ?? []).filter(
            (e) => e.entityId === expense.id,
          )}
          group={group}
        />
      </Card>
      {confirm && (
        <div className="modal-backdrop">
          <Card title="Hủy khoản chi này?">
            <p>
              Yêu cầu hủy được lưu vào lịch sử. Khoản chi chỉ được loại khỏi số
              dư khi đủ người trả chấp thuận.
            </p>
            <Field label="Lý do hủy khoản chi">
              <input
                value={reason}
                onChange={(e) => setReason(e.target.value)}
              />
            </Field>
            <ErrorText message={error} />
            <div className="form-footer">
              <Button variant="secondary" onClick={() => setConfirm(false)}>
                Quay lại
              </Button>
              <Button
                variant="danger"
                disabled={busy}
                onClick={async () => {
                  setBusy(true);
                  try {
                    await cancelExpense(expense.id, reason);
                    setConfirm(false);
                    setNotice(
                      "Đã ghi yêu cầu hủy; cần đủ người trả chấp thuận để loại khỏi sổ.",
                    );
                  } catch (e) {
                    setError((e as Error).message);
                  } finally {
                    setBusy(false);
                  }
                }}
              >
                Xác nhận hủy
              </Button>
            </div>
          </Card>
        </div>
      )}
    </>
  );
}
