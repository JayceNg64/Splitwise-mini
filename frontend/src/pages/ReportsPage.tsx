import { Select } from "../shared/ui/Select";
import { ActivityLog } from "../features/groups/ActivityLog";
import { useState } from "react";
import { useApp } from "../app/providers";
import {
  Badge,
  Button,
  Card,
  Empty,
  Field,
  PageTitle,
  ErrorText,
} from "../shared/ui";
import { money, dateLabel } from "../shared/lib/money";
import { useApi } from "../shared/lib/useApi";
import { downloadApi } from "../shared/lib/api";
import type { ApiExpense } from "../features/groups/api";
import type { Settlement } from "../features/groups/types";
type Report = {
  revision: number;
  generatedAt: string;
  memberShares: { memberId: string; name: string; amountMinor: string }[];
  totalExpenseMinor: string;
  expenses: ApiExpense[];
  settlements: Settlement[];
  ledgerVersion: number;
};
export function ReportsPage() {
  const { group, setNotice } = useApp();
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [category, setCategory] = useState("");
  const [memberId, setMemberId] = useState("");
  const [page, setPage] = useState(0);
  const [kind, setKind] = useState("all");
  const invalid = !!from && !!to && from > to;
  const query = new URLSearchParams({
    ...(from ? { from } : {}),
    ...(to ? { to } : {}),
    ...(category ? { category } : {}),
    ...(memberId ? { memberId } : {}),
  }).toString();
  const result = useApi<Report>(
    invalid ? null : `/groups/${group.id}/reports?${query}`,
    group.revision ?? group.version,
  );
  const [downloadError, setDownloadError] = useState("");
  const [downloading, setDownloading] = useState(false);
  const match = (date: string) =>
    !invalid && (!from || date >= from) && (!to || date <= to);
  const sourceExpenses = result.data?.expenses ?? [];
  const sourceSettlements = result.data?.settlements ?? [];
  const expenses = sourceExpenses.filter(
    (e) => !e.canceled && e.effective !== false && match(e.date),
  );
  const total = BigInt(result.data?.totalExpenseMinor ?? "0");
  const days = [...new Set(expenses.map((e) => e.date))].sort().map((date) => ({
    date,
    value: expenses
      .filter((e) => e.date === date)
      .reduce((sum, e) => sum + BigInt(e.amountMinor), 0n),
  }));
  const peak = days.reduce((max, d) => (d.value > max ? d.value : max), 1n);
  const categories = [...new Set(expenses.map((e) => e.category))]
    .map((name) => ({
      name,
      value: expenses
        .filter((e) => e.category === name)
        .reduce((sum, e) => sum + BigInt(e.amountMinor), 0n),
    }))
    .sort((a, b) => (a.value < b.value ? 1 : a.value > b.value ? -1 : 0));
  const rows = [
    ...(kind === "settlements"
      ? []
      : sourceExpenses
          .filter((e) => match(e.date))
          .map((e) => ({
            id: e.id,
            date: e.date,
            title: e.title,
            kind: "Khoản chi",
            amount: e.amountMinor,
            status: e.canceled
              ? "Đã hủy"
              : e.effective === false
                ? "Chưa có hiệu lực"
                : "Hợp lệ",
            tone: e.canceled ? "red" : "green",
          }))),
    ...(kind === "expenses"
      ? []
      : sourceSettlements
          .filter((s) => match(s.date))
          .map((s) => ({
            id: s.id,
            date: s.date,
            title: `${group.members.find((m) => m.id === s.from)?.name} → ${group.members.find((m) => m.id === s.to)?.name}`,
            kind: "Hoàn trả",
            amount: s.amountMinor,
            status: s.adjusted
              ? "Đã điều chỉnh"
              : s.status === "canceled"
                ? "Đã hủy"
                : s.status === "confirmed"
                  ? "Đã xác nhận"
                  : s.status === "pending"
                    ? "Chờ xác nhận"
                    : "Bị từ chối",
            tone:
              s.status === "confirmed" && !s.adjusted
                ? "green"
                : s.status === "pending"
                  ? "amber"
                  : "red",
          }))),
  ].sort((a, b) => b.date.localeCompare(a.date));
  return (
    <>
      <PageTitle
        title="Lịch sử & thống kê"
        subtitle="Phân tích chi tiêu và xuất dữ liệu đối soát của nhóm."
      >
        <Button
          icon="Download"
          disabled={invalid || !rows.length || downloading}
          onClick={async () => {
            setDownloading(true);
            setDownloadError("");
            try {
              await downloadApi(
                `/groups/${group.id}/reports/export?${query}&kind=${kind}&expectedRevision=${result.data?.revision}`,
                `splitwise-${group.id}.csv`,
              );
              setNotice("Đã xuất CSV theo bộ lọc hiện tại.");
            } catch (e) {
              setDownloadError((e as Error).message);
            } finally {
              setDownloading(false);
            }
          }}
        >
          Xuất CSV
        </Button>
      </PageTitle>
      <ErrorText message={result.error || downloadError} />
      {result.error && (
        <Button onClick={result.retry}>Thử tải lại báo cáo</Button>
      )}
      {result.loading && <p role="status">Đang tải báo cáo…</p>}
      <Card className="report-filters">
        <div className="fields">
          <Field label="Từ ngày">
            <input
              type="date"
              value={from}
              onChange={(e) => setFrom(e.target.value)}
              onInput={(e) => setFrom(e.currentTarget.value)}
            />
          </Field>
          <Field label="Đến ngày">
            <input
              type="date"
              min={from}
              value={to}
              onChange={(e) => setTo(e.target.value)}
              onInput={(e) => setTo(e.currentTarget.value)}
            />
          </Field>
        </div>
        <Field label="Danh mục">
          <input
            value={category}
            onChange={(e) => {
              setCategory(e.target.value);
              setPage(0);
            }}
            placeholder="Tất cả danh mục"
          />
        </Field>
        <Field label="Thành viên">
          <Select
            value={memberId}
            onChange={(e) => {
              setMemberId(e.target.value);
              setPage(0);
            }}
          >
            <option value="">Tất cả thành viên</option>
            {group.members.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Loại giao dịch">
          <Select value={kind} onChange={(e) => setKind(e.target.value)}>
            <option value="all">Tất cả giao dịch</option>
            <option value="expenses">Khoản chi</option>
            <option value="settlements">Hoàn trả</option>
          </Select>
        </Field>
        <small className="report-count">
          Hiển thị {rows.length} bản ghi · Phiên bản sổ #
          {result.data?.ledgerVersion} ·{" "}
          {result.data?.generatedAt &&
            new Date(result.data.generatedAt).toLocaleString("vi-VN")}
        </small>
      </Card>
      {invalid && (
        <ErrorText message="Ngày kết thúc phải bằng hoặc sau ngày bắt đầu." />
      )}
      <Card title="Phần chịu chi thực tế theo bộ lọc">
        <ul>
          {result.data?.memberShares.map((m) => (
            <li key={m.memberId}>
              {m.name}: {money(BigInt(m.amountMinor))}
            </li>
          ))}
        </ul>
        <p>
          Trung bình nhóm là chỉ số tham khảo, không thay thế phần chịu chi thực
          tế.
        </p>
      </Card>
      <div className="stats">
        <div className="stat">
          <p>TỔNG CHI</p>
          <strong>{money(total)}</strong>
          <small>{expenses.length} khoản chi hợp lệ</small>
        </div>
        <div className="stat cyan">
          <p>TRUNG BÌNH / NGƯỜI</p>
          <strong>
            {money(
              (total + BigInt(group.members.length) / 2n) /
                BigInt(Math.max(1, group.members.length)),
            )}
          </strong>
          <small>{group.members.length} thành viên · làm tròn đến đồng</small>
        </div>
        <div className="stat green">
          <p>DANH MỤC LỚN NHẤT</p>
          <strong>{categories[0]?.name ?? "Chưa có"}</strong>
          <small>
            {total
              ? ((Number(categories[0].value) / Number(total)) * 100)
                  .toFixed(1)
                  .replace(".", ",")
              : "0"}
            % tổng chi
          </small>
        </div>
      </div>
      <div className="columns wide report-charts">
        <Card
          title="Chi tiêu theo ngày"
          subtitle="Đơn vị: đồng · theo khoảng ngày đã chọn"
          action={<Badge tone="neutral">{days.length} NGÀY</Badge>}
        >
          <div className="bar-chart">
            {days.map((d) => (
              <div key={d.date}>
                <span>{money(d.value)}</span>
                <div
                  className={`bar ${d.value === peak ? "peak" : ""}`}
                  style={{
                    height: `${(Number(d.value) / Number(peak)) * 120}px`,
                  }}
                />
                <span>{dateLabel(d.date).slice(0, 5)}</span>
              </div>
            ))}
            {!days.length && (
              <Empty>Không có chi tiêu trong khoảng ngày.</Empty>
            )}
          </div>
        </Card>
        <Card title="Theo danh mục">
          {categories.map((c, i) => (
            <div className="category-row" key={c.name}>
              <span className={`category-dot category-${i % 4}`} />
              <span>{c.name}</span>
              <span>{money(c.value)}</span>
              <small>
                {total
                  ? ((Number(c.value) / Number(total)) * 100)
                      .toFixed(1)
                      .replace(".", ",")
                  : "0"}
                %
              </small>
            </div>
          ))}
          {!categories.length && <Empty>Chưa có danh mục.</Empty>}
        </Card>
      </div>
      <Card
        title="Lịch sử hoạt động"
        subtitle="Các khoản chi và hoàn trả theo ngày giao dịch. Khoản đã hủy được giữ để đối soát."
        className="ledger-card"
      >
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                {["Thời gian", "Loại", "Nội dung", "Số tiền", "Trạng thái"].map(
                  (t) => (
                    <th key={t}>{t}</th>
                  ),
                )}
              </tr>
            </thead>
            <tbody>
              {rows
                .slice(
                  Math.min(page, Math.max(0, Math.ceil(rows.length / 20) - 1)) *
                    20,
                  (Math.min(
                    page,
                    Math.max(0, Math.ceil(rows.length / 20) - 1),
                  ) +
                    1) *
                    20,
                )
                .map((r) => (
                  <tr key={r.id}>
                    <td>{dateLabel(r.date)}</td>
                    <td>{r.kind}</td>
                    <td>{r.title}</td>
                    <td>{money(r.amount)}</td>
                    <td>
                      <Badge tone={r.tone}>{r.status}</Badge>
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
        {!rows.length && <Empty>Không có giao dịch phù hợp.</Empty>}
      <div className="pagination">
        <Button disabled={page === 0} onClick={() => setPage((p) => p - 1)}>
          Trang trước
        </Button>
        <span>
          Trang{" "}
          {Math.min(page, Math.max(0, Math.ceil(rows.length / 20) - 1)) + 1}
        </span>
        <Button
          disabled={(page + 1) * 20 >= rows.length}
          onClick={() => setPage((p) => p + 1)}
        >
          Trang sau
        </Button>
      </div>
        <details className="activity-details">
          <summary>Nhật ký thay đổi của nhóm (toàn bộ thời gian)</summary>
          <p className="muted">
            Nhật ký từ máy chủ, gồm thời điểm thay đổi; danh sách dưới đây không
            áp dụng bộ lọc ngày.
          </p>
          <ActivityLog entries={group.activityEntries ?? []} group={group} />
        </details>
      </Card>
    </>
  );
}
