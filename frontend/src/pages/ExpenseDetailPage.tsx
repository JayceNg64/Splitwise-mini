import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useDemo } from "../app/providers";
import {
  Avatar,
  Badge,
  Button,
  Card,
  ErrorText,
  Icon,
  Notice,
  PageTitle,
} from "../shared/ui";
import { money, dateLabel } from "../shared/lib/money";
import { cancelExpense } from "../features/settlements/ledger";

import { categoryIcon } from "../features/expenses/ExpenseList";
export function ExpenseDetailPage() {
  const { group, updateGroup, setNotice } = useDemo();
  const { expenseId } = useParams();
  const expense = group.expenses.find((e) => e.id === expenseId);
  const [confirm, setConfirm] = useState(false);
  const [error, setError] = useState("");
  if (!expense) return <Card>Không tìm thấy khoản chi.</Card>;
  return (
    <>
      <PageTitle
        title={expense.title}
        subtitle={`Khoản chi #${expense.id} · ${dateLabel(expense.date)}`}
      >
        <Button
          variant="danger"
          icon="Trash2"
          disabled={expense.canceled}
          onClick={() => setConfirm(true)}
        >
          Hủy khoản chi
        </Button>
        {!expense.canceled && (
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
      <div className="columns">
        <Card>
          <div className="row between">
            <span className="expense-icon">
              <Icon name={categoryIcon[expense.category]} />
            </span>
            <Badge tone={expense.canceled ? "red" : "green"} icon="CircleCheck">
              {expense.canceled ? "ĐÃ HỦY" : "ĐANG HOẠT ĐỘNG"}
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
      {confirm && (
        <div className="modal-backdrop">
          <Card title="Hủy khoản chi này?">
            <p>
              Khoản chi sẽ được giữ trong lịch sử và không còn tính vào số dư.
            </p>
            <ErrorText message={error} />
            <div className="form-footer">
              <Button variant="secondary" onClick={() => setConfirm(false)}>
                Quay lại
              </Button>
              <Button
                variant="danger"
                onClick={() => {
                  try {
                    updateGroup((g) => cancelExpense(g, expense.id));
                    setConfirm(false);
                    setNotice("Đã hủy khoản chi và tính lại số dư.");
                  } catch (e) {
                    setError((e as Error).message);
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
