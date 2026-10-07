import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { useDemo } from "../app/providers";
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
import { balancesOf, recordSettlement } from "../features/settlements/ledger";
import { money, signedMoney, parseMoney, today } from "../shared/lib/money";
import type { Settlement } from "../features/groups/types";
export function SettlementFormPage() {
  const { group, state, updateGroup, setNotice } = useDemo();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const [from, setFrom] = useState(
    params.get("from") ??
      group.members.find((m) => m.id === "huy")?.id ??
      state.actorId,
  );
  const [to, setTo] = useState(
    params.get("to") ?? group.members.find((m) => m.id !== from)?.id ?? "",
  );
  const [amount, setAmount] = useState(params.get("amount") ?? "300000");
  const [date, setDate] = useState(today());
  const [note, setNote] = useState("");
  const [attachment, setAttachment] = useState<Settlement["attachment"]>();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [version] = useState(group.version);
  const balances = balancesOf(group);
  const fromMember = group.members.find((m) => m.id === from)!;
  const toMember = group.members.find((m) => m.id === to);
  const value = Number(amount);
  const validValue = Number.isSafeInteger(value) && value > 0;
  const pending = group.settlements.some(
    (s) => s.from === from && s.status === "pending",
  );
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const amountMinor = parseMoney(amount);
      updateGroup((g) =>
        recordSettlement(g, {
          id: `TT-${crypto.randomUUID()}`,
          from,
          to,
          amountMinor,
          date,
          note,
          status: "pending",
          ledgerVersion: version,
          attachment,
        }),
      );
      setNotice("Đã ghi nhận giao dịch chờ người nhận xác nhận.");
      navigate(`/groups/${group.id}/pending`);
    } catch (e) {
      setError((e as Error).message);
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
          subtitle={`Bản demo: khai báo thay cho ${fromMember.name}.`}
        >
          <form onSubmit={submit}>
            <div className="fields">
              <Field label="Người gửi">
                <select
                  value={from}
                  onChange={(e) => {
                    setFrom(e.target.value);
                    if (e.target.value === to)
                      setTo(
                        group.members.find((m) => m.id !== e.target.value)
                          ?.id ?? "",
                      );
                  }}
                >
                  {group.members.map((m) => (
                    <option value={m.id} key={m.id}>
                      {m.name}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Người nhận">
                <select
                  required
                  value={to}
                  onChange={(e) => setTo(e.target.value)}
                >
                  <option value="" disabled>
                    Chọn người nhận
                  </option>
                  {group.members
                    .filter((m) => m.id !== from)
                    .map((m) => (
                      <option value={m.id} key={m.id}>
                        {m.name}
                      </option>
                    ))}
                </select>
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
                  onChange={(e) => setAmount(e.target.value)}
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
              hint="PNG, JPG · tối đa 1 MB trong bản demo lưu trên trình duyệt"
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
                    file.size > 1024 * 1024
                  ) {
                    setError("Chọn ảnh PNG hoặc JPG không quá 1 MB.");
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
                trước khi khai báo thêm để tránh trùng.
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
                disabled={busy || pending || !toMember}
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
