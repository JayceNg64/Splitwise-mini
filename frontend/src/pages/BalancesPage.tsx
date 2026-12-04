import { Select } from "../shared/ui/Select";
import { useState } from "react";
import { useApp } from "../app/providers";
import { money } from "../shared/lib/money";
import { downloadCsv } from "../shared/lib/download";
import {
  Avatar,
  Badge,
  Button,
  Card,
  Field,
  Notice,
  PageTitle,
} from "../shared/ui";
export function BalancesPage() {
  const { group, state, setNotice } = useApp();
  const [memberId, setMemberId] = useState(state.actorId);
  const active = group.expenses.filter(
    (e) => !e.canceled && e.effective !== false,
  );
  const rows = group.members.map((member) => {
    const paid = active
      .flatMap((e) => e.payers)
      .filter((p) => p.memberId === member.id)
      .reduce((sum, p) => sum + p.amountMinor, 0);
    const share = active
      .flatMap((e) => e.shares)
      .filter((p) => p.memberId === member.id)
      .reduce((sum, p) => sum + p.amountMinor, 0);
    const confirmed = group.settlements.filter(
      (s) => s.status === "confirmed" && !s.adjusted,
    );
    const sent = confirmed
      .filter((s) => s.from === member.id)
      .reduce((sum, s) => sum + s.amountMinor, 0);
    const received = confirmed
      .filter((s) => s.to === member.id)
      .reduce((sum, s) => sum + s.amountMinor, 0);
    return {
      member,
      paid,
      share,
      sent,
      received,
      balance: paid - share + sent - received,
    };
  });
  const selected = rows.find((r) => r.member.id === memberId) ?? rows[0];
  const total = rows.reduce((sum, r) => sum + r.balance, 0);
  return (
    <>
      <PageTitle
        title="Sổ số dư"
        subtitle="Nguồn dữ liệu duy nhất cho mọi gợi ý hoàn trả trong nhóm."
      >
        <Badge tone="neutral">PHIÊN BẢN #{group.version}</Badge>
        <Button
          variant="secondary"
          icon="Download"
          onClick={() => {
            downloadCsv(`so-so-du-${group.id}.csv`, [
              [
                "Thành viên",
                "Đã thanh toán",
                "Phải chịu",
                "Đã gửi hoàn trả",
                "Đã nhận hoàn trả",
                "Số dư",
              ],
              ...rows.map((r) => [
                r.member.name,
                r.paid,
                r.share,
                r.sent,
                r.received,
                r.balance,
              ]),
            ]);
            setNotice("Đã xuất sổ số dư CSV.");
          }}
        >
          Tải sổ
        </Button>
      </PageTitle>
      <Notice title="Cách tính số dư">
        Số dư = Đã thanh toán − Phần phải chịu + Đã gửi hoàn trả − Đã nhận hoàn
        trả. Số dương là còn được nhận; số âm là đang nợ. Chỉ tính hoàn trả đã
        xác nhận.
      </Notice>
      <Card
        title="Sổ hiện tại"
        subtitle={`Chốt theo ${active.length} khoản chi hợp lệ · phiên bản #${group.version}`}
        className="ledger-current"
      >
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                {[
                  "Thành viên",
                  "Đã thanh toán",
                  "Phải chịu",
                  "Đã gửi hoàn trả",
                  "Đã nhận hoàn trả",
                  "Số dư",
                ].map((t) => (
                  <th key={t}>{t}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.member.id}>
                  <td>
                    <button
                      className="member-select"
                      onClick={() => setMemberId(r.member.id)}
                    >
                      <Avatar member={r.member} size="small" />
                      {r.member.name}
                    </button>
                  </td>
                  <td>{money(r.paid)}</td>
                  <td>{money(r.share)}</td>
                  <td>{money(r.sent)}</td>
                  <td>{money(r.received)}</td>
                  <td
                    className={
                      r.balance < 0 ? "balance-negative" : "balance-positive"
                    }
                  >
                    {r.balance < 0 ? "↗ " : r.balance > 0 ? "↙ " : ""}
                    {money(Math.abs(r.balance))}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="row between ledger-total">
          <span>Tổng số dư toàn nhóm</span>
          <Badge tone={total === 0 ? "green" : "red"}>
            {money(total)} · {total === 0 ? "ĐÃ ĐỐI CHIẾU" : "CẦN KIỂM TRA"}
          </Badge>
        </div>
      </Card>
      <div className="columns wide ledger-explanation">
        <Card
          title={`Vì sao ${selected.member.name} ${selected.balance > 0 ? "còn được nhận" : selected.balance < 0 ? "đang nợ" : "đã cân bằng"}${selected.balance ? ` ${money(Math.abs(selected.balance))}` : ""}?`}
        >
          <Field label="Xem giải thích cho">
            <Select
              value={selected.member.id}
              onChange={(e) => setMemberId(e.target.value)}
            >
              {rows.map((r) => (
                <option key={r.member.id} value={r.member.id}>
                  {r.member.name}
                </option>
              ))}
            </Select>
          </Field>
          <div className="balance-formula">
            {[
              ["Đã thanh toán", selected.paid, ""],
              ["Phần phải chịu", selected.share, "− "],
              ["Đã gửi", selected.sent, "+ "],
              ["Đã nhận", selected.received, "− "],
            ].map(([label, value, sign], i) => (
              <div key={String(label)} className={i === 0 ? "cyan" : ""}>
                <span>
                  {sign}
                  {money(Number(value))}
                </span>
                <small>{label}</small>
              </div>
            ))}
          </div>
        </Card>
        <Card title="Chú giải trạng thái">
          <div className="status-legend">
            <Badge>↙ CÒN ĐƯỢC NHẬN · số dư dương</Badge>
            <Badge tone="red">↗ ĐANG NỢ · số dư âm</Badge>
            <Badge tone="neutral">ĐÃ CÂN BẰNG · số dư 0 ₫</Badge>
          </div>
        </Card>
      </div>
    </>
  );
}
