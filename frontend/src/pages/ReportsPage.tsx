import { useState } from "react";
import { useDemo } from "../app/providers";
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
import { downloadCsv } from "../shared/lib/download";
export function ReportsPage() {
  const { group, setNotice } = useDemo();
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [kind, setKind] = useState("all");
  const invalid = !!from && !!to && from > to;
  const match = (date: string) =>
    !invalid && (!from || date >= from) && (!to || date <= to);
  const expenses = group.expenses.filter((e) => !e.canceled && match(e.date));
  const total = expenses.reduce((sum, e) => sum + e.amountMinor, 0);
  const days = [...new Set(expenses.map((e) => e.date))].sort().map((date) => ({
    date,
    value: expenses
      .filter((e) => e.date === date)
      .reduce((sum, e) => sum + e.amountMinor, 0),
  }));
  const peak = Math.max(1, ...days.map((d) => d.value));
  const categories = [...new Set(expenses.map((e) => e.category))]
    .map((name) => ({
      name,
      value: expenses
        .filter((e) => e.category === name)
        .reduce((sum, e) => sum + e.amountMinor, 0),
    }))
    .sort((a, b) => b.value - a.value);
  const rows = [
    ...(kind === "settlements"
      ? []
      : group.expenses
          .filter((e) => match(e.date))
          .map((e) => ({
            id: e.id,
            date: e.date,
            title: e.title,
            kind: "Khoản chi",
            amount: e.amountMinor,
            status: e.canceled ? "Đã hủy" : "Hợp lệ",
            tone: e.canceled ? "red" : "green",
          }))),
    ...(kind === "expenses"
      ? []
      : group.settlements
          .filter((s) => match(s.date))
          .map((s) => ({
            id: s.id,
            date: s.date,
            title: `${group.members.find((m) => m.id === s.from)?.name} → ${group.members.find((m) => m.id === s.to)?.name}`,
            kind: "Hoàn trả",
            amount: s.amountMinor,
            status:
              s.status === "confirmed"
                ? "Đã xác nhận"
                : s.status === "pending"
                  ? "Chờ xác nhận"
                  : "Bị từ chối",
            tone:
              s.status === "confirmed"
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
          disabled={invalid || !rows.length}
          onClick={() => {
            downloadCsv(`splitwise-${group.id}.csv`, [
              ["Ngày", "Loại", "Nội dung", "Số tiền (VND)", "Trạng thái"],
              ...rows.map((r) => [r.date, r.kind, r.title, r.amount, r.status]),
            ]);
            setNotice("Đã xuất CSV theo bộ lọc hiện tại.");
          }}
        >
          Xuất CSV
        </Button>
      </PageTitle>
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
        <Field label="Loại giao dịch">
          <select value={kind} onChange={(e) => setKind(e.target.value)}>
            <option value="all">Tất cả giao dịch</option>
            <option value="expenses">Khoản chi</option>
            <option value="settlements">Hoàn trả</option>
          </select>
        </Field>
        <small className="report-count">
          Hiển thị {rows.length} bản ghi · Phiên bản sổ #{group.version}
        </small>
      </Card>
      {invalid && (
        <ErrorText message="Ngày kết thúc phải bằng hoặc sau ngày bắt đầu." />
      )}
      <div className="stats">
        <div className="stat">
          <p>TỔNG CHI</p>
          <strong>{money(total)}</strong>
          <small>{expenses.length} khoản chi hợp lệ</small>
        </div>
        <div className="stat cyan">
          <p>TRUNG BÌNH / NGƯỜI</p>
          <strong>
            {money(Math.round(total / Math.max(1, group.members.length)))}
          </strong>
          <small>{group.members.length} thành viên · làm tròn đến đồng</small>
        </div>
        <div className="stat green">
          <p>DANH MỤC LỚN NHẤT</p>
          <strong>{categories[0]?.name ?? "Chưa có"}</strong>
          <small>
            {total
              ? ((categories[0].value / total) * 100)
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
                  style={{ height: `${(d.value / peak) * 120}px` }}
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
                  ? ((c.value / total) * 100).toFixed(1).replace(".", ",")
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
              {rows.map((r) => (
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
        <details className="activity-details">
          <summary>Nhật ký thay đổi của nhóm (toàn bộ thời gian)</summary>
          <p className="muted">
            Nhật ký demo cũ chưa lưu thời điểm; danh sách dưới đây không áp dụng
            bộ lọc ngày.
          </p>
          <ul>
            {group.activity.map((entry, i) => (
              <li key={i}>{entry}</li>
            ))}
          </ul>
        </details>
      </Card>
    </>
  );
}
