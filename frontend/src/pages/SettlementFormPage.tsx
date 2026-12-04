import { Select } from "../shared/ui/Select";
import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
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
import { balancesOf } from "../features/settlements/ledger";
import { money, signedMoney, parseMoney, today } from "../shared/lib/money";
import type { Settlement } from "../features/groups/types";
export function SettlementFormPage() {
  const { group, state, recordSettlement, setNotice } = useApp();
  const [ackDuplicate, setAckDuplicate] = useState(false);
  const [ackOverpayment, setAckOverpayment] = useState(false);
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const from = state.actorId;
  const [to, setTo] = useState(
    params.get("to") ??
      group.members.find((m) => m.id !== from && m.userId && !m.inactive)?.id ??
      "",
  );
  const [amount, setAmount] = useState(
    params.get("from") === from ? (params.get("amount") ?? "") : "",
  );
  const [date, setDate] = useState(today());
  const [note, setNote] = useState("");
  const [attachment, setAttachment] = useState<Settlement["attachment"]>();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [version, setVersion] = useState(group.version);
  const balances = balancesOf(group);
  const fromMember = group.members.find((m) => m.id === from)!;
  const toMember = group.members.find((m) => m.id === to);
  const value = Number(amount);
  const validValue = Number.isSafeInteger(value) && value > 0;
  const overpayment =
    validValue &&
    value >
      Math.max(
        0,
        -(balances.find((b) => b.memberId === from)?.balanceMinor ?? 0),
      );
  const pending = group.settlements.some(
    (s) =>
      s.from === from &&
      s.to === to &&
      s.amountMinor === value &&
      s.date === date &&
      s.status === "pending",
  );
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const amountMinor = parseMoney(amount);
      await recordSettlement(
        {
          id: `TT-${crypto.randomUUID()}`,
          from,
          to,
          amountMinor,
          date,
          note,
          status: "pending",
          ledgerVersion: version,
          attachment,
        },
        ackDuplicate,
        ackOverpayment,
      );
      setNotice("Đã ghi nhận giao dịch chờ người nhận xác nhận.");
      navigate(`/groups/${group.id}/pending`);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <>
      <PageTitle
        title="Khai báo hoàn trả"
        subtitle="Ghi nhận một phần khoản nợ; người nhận sẽ xác nhận trước khi cập nhật sổ."
      >
        <Badge tone="cyan" icon="ArrowLeftRight1">
          GIAO DỊCH MỚI
        </Badge>
      </PageTitle>
      <div className="columns wide">
        <Card
          title="Thông tin giao dịch"
          subtitle={`Người khai báo: ${fromMember.name}.`}
        >
          <form onSubmit={submit}>
            {!group.members.some(
              (m) => m.id !== from && m.userId && !m.inactive,
            ) && (
              <Notice
                title="Chưa có người nhận đã liên kết tài khoản"
                tone="amber"
              >
                Mời thành viên nhận lời mời trước khi khai báo hoàn trả.{" "}
                <Link to={`/groups/${group.id}/members`}>
                  Quản lý thành viên
                </Link>
              </Notice>
            )}
            {version !== group.version && (
              <Notice title="Sổ đã thay đổi" tone="amber">
                Hãy kiểm tra lại khoản hoàn trả.{" "}
                <Button onClick={() => setVersion(group.version)}>
                  Tôi đã kiểm tra sổ mới
                </Button>
              </Notice>
            )}
            <div className="fields">
              <Field label="Người gửi">
                <Select value={from} disabled>
                  {group.members.map((m) => (
                    <option value={m.id} key={m.id}>
                      {m.name}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="Người nhận">
                <Select
                  required
                  value={to}
                  onChange={(e) => setTo(e.target.value)}
                >
                  <option value="" disabled>
                    Chọn người nhận
                  </option>
                  {group.members
                    .filter((m) => m.id !== from && m.userId && !m.inactive)
                    .map((m) => (
                      <option value={m.id} key={m.id}>
                        {m.name}
                      </option>
                    ))}
                </Select>
              </Field>
            </div>
            <div className="row soft-row cyan">
              <Avatar member={fromMember} size="large" />
              <div className="grow">
                <small>NGƯỜI GỬI</small>
                <p>{fromMember.name}</p>
              </div>
              <Icon name="ArrowRight" />
              {toMember && (
                <>
                  <Avatar member={toMember} size="large" />
                  <div className="grow">
                    <small>NGƯỜI NHẬN</small>
                    <p>{toMember.name}</p>
                  </div>
                </>
              )}
            </div>
            <div className="fields" style={{ marginTop: 22 }}>
              <Field
                label="Số tiền hoàn trả"
                hint={`Số dư đang nợ: ${money(Math.max(0, -(balances.find((b) => b.memberId === from)?.balanceMinor ?? 0)))}`}
              >
                <input
                  required
                  inputMode="numeric"
                  value={amount}
                  onChange={(e) => {
                    setAmount(e.target.value);
                    setAckOverpayment(false);
                    setAckDuplicate(false);
                  }}
                />
              </Field>
              <Field label="Ngày chuyển">
                <input
                  required
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                />
              </Field>
            </div>
            <Field
              label="Ghi chú"
              hint="Hiển thị với cả người gửi và người nhận."
            >
              <input
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Ví dụ: Chuyển trước một phần tiền homestay"
              />
            </Field>
            <Field
              label="Đính kèm ảnh chuyển khoản"
              hint="PNG, JPG · tối đa 2 MB"
            >
              <input
                type="file"
                accept="image/png,image/jpeg"
                onChange={(e) => {
                  setError("");
                  setAttachment(undefined);
                  const file = e.target.files?.[0];
                  if (!file) return;
                  if (
                    !["image/png", "image/jpeg"].includes(file.type) ||
                    file.size > 2 * 1024 * 1024
                  ) {
                    setError("Chọn ảnh PNG hoặc JPG không quá 2 MB.");
                    e.target.value = "";
                    return;
                  }
                  setBusy(true);
                  const reader = new FileReader();
                  reader.onload = () => {
                    setAttachment({
                      name: file.name,
                      data: String(reader.result),
                    });
                    setBusy(false);
                  };
                  reader.onerror = () => {
                    setError("Không đọc được tệp.");
                    setBusy(false);
                  };
                  reader.readAsDataURL(file);
                }}
              />
            </Field>
            {attachment && <small>Đã chọn {attachment.name}</small>}
            {pending && (
              <Notice
                title="Người gửi còn giao dịch chờ"
                tone="amber"
                icon="TriangleAlert"
              >
                <Link to={`/groups/${group.id}/pending`}>
                  <u>Xử lý các khoản đang chờ</u>
                </Link>{" "}
                để đối chiếu.{" "}
                <label>
                  <input
                    type="checkbox"
                    checked={ackDuplicate}
                    onChange={(e) => setAckDuplicate(e.target.checked)}
                  />
                  Tôi xác nhận đây là lần chuyển tiền khác.
                </label>
              </Notice>
            )}
            {overpayment && (
              <Notice title="Số tiền vượt số dư đang nợ" tone="amber">
                Sau khi xác nhận, bạn có thể trở thành người được nhận tiền.{" "}
                <label>
                  <input
                    type="checkbox"
                    checked={ackOverpayment}
                    onChange={(e) => setAckOverpayment(e.target.checked)}
                  />
                  Tôi đã kiểm tra và đồng ý ghi nhận số tiền trả vượt.
                </label>
              </Notice>
            )}
            <ErrorText message={error} />
            <div className="form-footer">
              <Link
                className="button secondary"
                to={`/groups/${group.id}/settlements`}
              >
                Hủy
              </Link>
              <Button
                type="submit"
                disabled={
                  busy ||
                  (overpayment && !ackOverpayment) ||
                  (pending && !ackDuplicate) ||
                  group.archived ||
                  group.members.find((m) => m.id === from)?.role === "viewer" ||
                  !toMember?.userId ||
                  version !== group.version
                }
                icon="Send"
              >
                Gửi để xác nhận
              </Button>
            </div>
          </form>
        </Card>
        <div className="stack">
          <Card
            title="Sau khi xác nhận"
            subtitle={`Dự kiến trên phiên bản sổ #${group.version + 1}`}
          >
            {[from, to].filter(Boolean).map((id) => {
              const old =
                balances.find((b) => b.memberId === id)?.balanceMinor ?? 0;
              const next =
                old + (validValue ? (id === from ? value : -value) : 0);
              return (
                <div className="soft-row balance-preview" key={id}>
                  <div className="row between">
                    <span>{group.members.find((m) => m.id === id)?.name}</span>
                    <Badge tone={next < 0 ? "red" : "green"}>
                      {next < 0
                        ? "Đang nợ"
                        : next > 0
                          ? "Còn được nhận"
                          : "Cân bằng"}
                    </Badge>
                  </div>
                  <p>
                    <s className="muted">{signedMoney(old)}</s> →{" "}
                    {signedMoney(next)}
                  </p>
                </div>
              );
            })}
          </Card>
          <Notice
            title="Chưa cập nhật sổ ngay"
            tone="amber"
            icon="TriangleAlert"
          >
            Giao dịch ở trạng thái Chờ xác nhận cho đến khi người nhận đồng ý.
          </Notice>
        </div>
      </div>
    </>
  );
}
