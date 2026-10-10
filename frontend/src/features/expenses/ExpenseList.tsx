import { Link } from "react-router-dom";
import type { Expense } from "../groups/types";
import { useApp } from "../../app/providers";
import { Empty, Icon } from "../../shared/ui";
import { money, dateLabel } from "../../shared/lib/money";
export const categoryIcon: Record<string, string> = {
  "Lưu trú": "BedDouble",
  "Ăn uống": "Utensils",
  "Di chuyển": "CarFront",
  "Cà phê": "Coffee",
  Khác: "ReceiptText",
};
export function ExpenseList({ expenses }: { expenses: Expense[] }) {
  const { group } = useApp();
  return (
    <>
      {!expenses.length && <Empty>Chưa có khoản chi phù hợp.</Empty>}
      {expenses.map((e) => (
        <Link
          className="expense-row"
          key={e.id}
          to={`/groups/${group.id}/expenses/${e.id}`}
        >
          <span className="expense-icon">
            <Icon name={categoryIcon[e.category] || "ReceiptText"} />
          </span>
          <div className="grow">
            <p>
              {e.title}
              {e.canceled
                ? " · Đã hủy"
                : e.proposal?.status === "pending"
                  ? " · Chờ người trả xác nhận"
                  : e.effective === false
                    ? " · Chưa có hiệu lực"
                    : ""}
            </p>
            <small>
              {e.payers
                .map(
                  (p) =>
                    group.members
                      .find((m) => m.id === p.memberId)
                      ?.name.split(" ")[0],
                )
                .join(", ")}{" "}
              đã trả · {dateLabel(e.date)}
            </small>
          </div>
          <span className="amount">{money(e.amountMinor)}</span>
          <Icon name="ChevronRight1" />
        </Link>
      ))}
    </>
  );
}
