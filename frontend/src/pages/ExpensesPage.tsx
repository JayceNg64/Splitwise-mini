import { Select } from "../shared/ui/Select";
import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useApp } from "../app/providers";

import { ExpenseList } from "../features/expenses/ExpenseList";
import { useApi } from "../shared/lib/useApi";
import type { Page } from "../shared/lib/api";
import { mapExpense, type ApiExpense } from "../features/groups/api";

import { Card, PageTitle, Icon, Field, Button, ErrorText } from "../shared/ui";
export function ExpensesPage() {
  const { group } = useApp();
  const [params, setParams] = useSearchParams();
  const query = params.get("q") || "";
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [category, setCategory] = useState("");
  const [memberId, setMemberId] = useState("");
  const [includeCanceled, setIncludeCanceled] = useState(false);
  const offset = Math.max(0, Number(params.get("offset")) || 0);
  const filter = new URLSearchParams({
    ...(from ? { from } : {}),
    ...(to ? { to } : {}),
    ...(category ? { category } : {}),
    ...(memberId ? { memberId } : {}),
    q: query,
    limit: "20",
    offset: String(offset),
    ...(includeCanceled ? {} : { canceled: "false" }),
  });
  const result = useApi<Page<ApiExpense>>(
    `/groups/${group.id}/expenses?${filter}`,
    group.revision ?? group.version,
  );
  const expenses = result.data?.items.map((e) => mapExpense(e)) ?? [];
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
        <div className="fields">
          <Field label="Từ ngày">
            <input
              type="date"
              value={from}
              onChange={(e) => {
                setFrom(e.target.value);
                setParams({ q: query });
              }}
            />
          </Field>
          <Field label="Đến ngày">
            <input
              type="date"
              value={to}
              onChange={(e) => {
                setTo(e.target.value);
                setParams({ q: query });
              }}
            />
          </Field>
          <Field label="Danh mục">
            <input
              value={category}
              onChange={(e) => {
                setCategory(e.target.value);
                setParams({ q: query });
              }}
            />
          </Field>
          <Field label="Thành viên">
            <Select
              value={memberId}
              onChange={(e) => {
                setMemberId(e.target.value);
                setParams({ q: query });
              }}
            >
              <option value="">Tất cả</option>
              {group.members.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
            </Select>
          </Field>
        </div>
        <label className="check">
          <input
            type="checkbox"
            checked={includeCanceled}
            onChange={(e) => {
              setIncludeCanceled(e.target.checked);
              setParams(query ? { q: query } : {});
            }}
          />
          Hiển thị khoản chi đã hủy
        </label>
        <ErrorText message={result.error ?? ""} />
        {result.error && <Button onClick={result.retry}>Thử lại</Button>}
        {result.loading ? (
          <p role="status">Đang tải khoản chi…</p>
        ) : (
          <ExpenseList expenses={expenses} />
        )}
        <div className="pagination">
          <span>{result.data?.total ?? 0} khoản chi</span>
          <Button
            variant="secondary"
            disabled={!offset || result.loading}
            onClick={() =>
              setParams({ q: query, offset: String(Math.max(0, offset - 20)) })
            }
          >
            Trang trước
          </Button>
          <Button
            variant="secondary"
            disabled={!result.data?.hasMore || result.loading}
            onClick={() => setParams({ q: query, offset: String(offset + 20) })}
          >
            Trang sau
          </Button>
        </div>
      </Card>
    </>
  );
}
