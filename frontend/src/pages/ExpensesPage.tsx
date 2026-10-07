import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useDemo } from "../app/providers";

import { ExpenseList } from "../features/expenses/ExpenseList";

import { Card, PageTitle, Icon, Field } from "../shared/ui";
export function ExpensesPage() {
  const { group } = useDemo();
  const [params, setParams] = useSearchParams();
  const query = params.get("q") || "";
  const [includeCanceled, setIncludeCanceled] = useState(false);
  const expenses = group.expenses.filter(
    (e) =>
      (includeCanceled || !e.canceled) &&
      e.title.toLocaleLowerCase("vi").includes(query.toLocaleLowerCase("vi")),
  );
  return (
    <>
      <PageTitle
        title="Khoản chi"
        subtitle="Theo dõi các khoản chi và phần đóng góp của từng thành viên."
      >
        <Link className="button" to={`/groups/${group.id}/expenses/new`}>
          <Icon name="Plus" />
          Thêm khoản chi
        </Link>
      </PageTitle>
      <Card>
        <Field label="Tìm khoản chi">
          <input
            value={query}
            onChange={(e) =>
              setParams(e.target.value ? { q: e.target.value } : {})
            }
            placeholder="Tên khoản chi…"
          />
        </Field>
        <label className="check">
          <input
            type="checkbox"
            checked={includeCanceled}
            onChange={(e) => setIncludeCanceled(e.target.checked)}
          />
          Hiển thị khoản chi đã hủy
        </label>
        <ExpenseList expenses={expenses} />
      </Card>
    </>
  );
}
