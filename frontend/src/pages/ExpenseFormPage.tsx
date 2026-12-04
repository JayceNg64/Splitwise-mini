import { Select } from "../shared/ui/Select";
import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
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
import { money, parseMoney, today, dateLabel } from "../shared/lib/money";
import { splitEqual, splitWeighted } from "../features/settlements/ledger";
import type { Expense, Allocation } from "../features/groups/types";
import { categoryIcon } from "../features/expenses/ExpenseList";
type AmountRow = { memberId: string; value: string };
export function ExpenseFormPage() {
  const { group, saveExpense, setNotice, user, state } = useApp();
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [version, setVersion] = useState(group.version);
  const { expenseId } = useParams();
  const activeMembers = group.members.filter(
    (m) => !m.inactive && m.role !== "viewer",
  );
  const navigate = useNavigate();
  const existing = group.expenses.find((e) => e.id === expenseId);
  const [title, setTitle] = useState(existing?.title ?? "");
  const [amount, setAmount] = useState(
    existing ? String(existing.amountMinor) : "",
  );
  const [date, setDate] = useState(existing?.date ?? today());
  const [category, setCategory] = useState(existing?.category ?? "Lưu trú");
  const [split, setSplit] = useState<Expense["split"]>(
    existing?.split ?? "equal",
  );
  const [payers, setPayers] = useState<AmountRow[]>(
    existing?.payers.map((p) => ({
      memberId: p.memberId,
      value: String(p.amountMinor),
    })) ?? [{ memberId: state.actorId, value: "" }],
  );
  const [selected, setSelected] = useState(
    existing?.shares.map((s) => s.memberId) ??
      activeMembers.filter((m) => !m.inactive).map((m) => m.id),
  );
  const [values, setValues] = useState<Record<string, string>>(
    Object.fromEntries(
      activeMembers.map((m) => [
        m.id,
        existing?.split === "amount"
          ? String(
              existing.shares.find((s) => s.memberId === m.id)?.amountMinor ??
                0,
            )
          : String(existing?.weights?.[m.id] ?? 1),
      ]),
    ),
  );
  const [error, setError] = useState("");
  if (expenseId && !existing) return <Card>Không tìm thấy khoản chi.</Card>;
  const actor = activeMembers.find((m) => m.id === state.actorId);
  if (
    group.archived ||
    actor?.role === "viewer" ||
    (existing &&
      (existing.canceled ||
        existing.proposal?.status === "pending" ||
        existing.createdBy !== user?.id))
  )
    return <Card>Bạn không có quyền sửa khoản chi này.</Card>;
  let shares: Allocation[] = [];
  let previewError = "";
  try {
    const amountMinor = parseMoney(amount);
    if (!selected.length)
      throw new Error("Chọn ít nhất một người chịu khoản chi.");
    shares =
      split === "equal"
        ? splitEqual(amountMinor, selected)
        : split === "weighted"
          ? splitWeighted(
              amountMinor,
              selected.map((memberId) => ({
                memberId,
                weight: Number(values[memberId]),
              })),
            )
          : selected.map((memberId) => ({
              memberId,
              amountMinor: Number(values[memberId]),
            }));
    if (
      shares.some(
        (s) => !Number.isSafeInteger(s.amountMinor) || s.amountMinor < 0,
      )
    )
      throw new Error("Phần chia phải là số nguyên không âm.");
  } catch (e) {
    previewError = (e as Error).message;
  }
  const sharesTotal = shares.reduce((a, s) => a + s.amountMinor, 0);
  const paidTotal = payers.reduce((a, p) => a + (Number(p.value) || 0), 0);
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      if (previewError) throw new Error(previewError);
      const amountMinor = parseMoney(amount);
      if (sharesTotal !== amountMinor)
        throw new Error("Tổng phần chịu phải bằng tổng khoản chi.");
      const rows = payers.map((p) => ({
        memberId: p.memberId,
        amountMinor: parseMoney(p.value),
      }));
      if (rows.reduce((a, r) => a + r.amountMinor, 0) !== amountMinor)
        throw new Error("Tổng tiền của người trả phải bằng tổng khoản chi.");
      const expense: Expense = {
        id: existing?.id ?? `CP-${crypto.randomUUID()}`,
        title: title.trim(),
        amountMinor,
        date,
        category,
        payers: rows,
        shares,
        split,
        weights:
          split === "weighted"
            ? Object.fromEntries(selected.map((id) => [id, Number(values[id])]))
            : undefined,
        history: [
          `${existing ? "Chỉnh sửa" : "Tạo"} khoản chi · ${dateLabel(today())}`,
          ...(existing?.history ?? []),
        ],
      };
      const result = await saveExpense(
        expense,
        !!existing,
        version,
        existing ? reason : undefined,
      );
      setNotice(
        "Đã lưu khoản chi. Sổ chỉ thay đổi khi đủ xác nhận của người trả.",
      );
      navigate(`/groups/${group.id}/expenses/${result.expense.id}`);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <PageTitle
        title={existing ? "Chỉnh sửa khoản chi" : "Thêm khoản chi"}
        subtitle="Ghi nhận người trả, người chịu và cách chia trong một bước."
      >
        <Badge tone="cyan">{existing ? "CHỈNH SỬA" : "KHOẢN CHI MỚI"}</Badge>
      </PageTitle>
      <form onSubmit={submit}>
        {version !== group.version && (
          <Notice title="Sổ đã thay đổi" tone="amber">
            Kiểm tra số tiền và người chia trước khi lưu lại.{" "}
            <Button onClick={() => setVersion(group.version)}>
              Tôi đã kiểm tra sổ mới
            </Button>
          </Notice>
        )}
        <fieldset
          disabled={busy}
          style={{ border: 0, padding: 0, margin: 0, minWidth: 0 }}
        >
          {existing && (
            <Field label="Lý do sửa khoản chi">
              <input
                required
                value={reason}
                onChange={(e) => setReason(e.target.value)}
              />
            </Field>
          )}
          <div className="columns">
            <div className="stack">
              <Card
                title="Thông tin khoản chi"
                subtitle="Các trường có dấu * là bắt buộc."
              >
                <div className="fields">
                  <Field label="Tên khoản chi *">
                    <input
                      required
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      placeholder="Ví dụ: Homestay Pine Hill"
                    />
                  </Field>
                  <Field
                    label="Số tiền *"
                    hint="VND · Nhập số nguyên, ví dụ 3200000"
                  >
                    <input
                      inputMode="numeric"
                      required
                      value={amount}
                      onChange={(e) => {
                        setAmount(e.target.value);
                        if (payers.length === 1)
                          setPayers([{ ...payers[0], value: e.target.value }]);
                      }}
                      placeholder="3200000"
                    />
                  </Field>
                  <Field label="Ngày chi">
                    <input
                      required
                      type="date"
                      value={date}
                      onChange={(e) => setDate(e.target.value)}
                    />
                  </Field>
                  <Field label="Danh mục">
                    <Select
                      value={category}
                      onChange={(e) => setCategory(e.target.value)}
                    >
                      {Object.keys(categoryIcon).map((c) => (
                        <option key={c}>{c}</option>
                      ))}
                    </Select>
                  </Field>
                </div>
              </Card>
              <Card
                title="Nhiều người thanh toán"
                subtitle="Tổng phần đã trả phải bằng số tiền khoản chi."
                action={
                  <Button
                    variant="secondary small"
                    icon="Plus"
                    disabled={payers.length === activeMembers.length}
                    onClick={() =>
                      setPayers([
                        ...payers,
                        {
                          memberId: activeMembers.find(
                            (m) => !payers.some((p) => p.memberId === m.id),
                          )!.id,
                          value: "",
                        },
                      ])
                    }
                  >
                    Thêm người trả
                  </Button>
                }
              >
                {payers.map((p, i) => (
                  <div className="soft-row" key={i}>
                    <div className="row">
                      <Avatar
                        member={activeMembers.find((m) => m.id === p.memberId)!}
                      />
                      <Select
                        aria-label={`Người trả ${i + 1}`}
                        className="input"
                        value={p.memberId}
                        onChange={(e) =>
                          setPayers(
                            payers.map((row, index) =>
                              index === i
                                ? { ...row, memberId: e.target.value }
                                : row,
                            ),
                          )
                        }
                      >
                        {activeMembers
                          .filter(
                            (m) =>
                              m.id === p.memberId ||
                              !payers.some((row) => row.memberId === m.id),
                          )
                          .map((m) => (
                            <option key={m.id} value={m.id}>
                              {m.name}
                            </option>
                          ))}
                      </Select>
                      <input
                        className="input"
                        aria-label={`Số tiền người trả ${i + 1}`}
                        inputMode="numeric"
                        required
                        value={p.value}
                        onChange={(e) =>
                          setPayers(
                            payers.map((row, index) =>
                              index === i
                                ? { ...row, value: e.target.value }
                                : row,
                            ),
                          )
                        }
                      />
                      <Button
                        variant="ghost"
                        disabled={payers.length === 1}
                        aria-label={`Xóa người trả ${i + 1}`}
                        onClick={() =>
                          setPayers(payers.filter((_, index) => index !== i))
                        }
                      >
                        <Icon name="X" />
                      </Button>
                    </div>
                  </div>
                ))}
                <small>Tổng đã trả: {money(paidTotal)}</small>
              </Card>
            </div>
            <Card
              title="Chia cho nhóm con"
              subtitle={`${selected.length}/${activeMembers.length} thành viên chịu khoản chi`}
            >
              <div className="tabs" role="group" aria-label="Cách chia">
                {(
                  [
                    ["equal", "Chia đều"],
                    ["amount", "Số tiền"],
                    ["weighted", "Trọng số"],
                  ] as const
                ).map(([id, label]) => (
                  <button
                    type="button"
                    key={id}
                    className={split === id ? "active" : ""}
                    aria-pressed={split === id}
                    onClick={() => {
                      setSplit(id);
                      setValues(
                        Object.fromEntries(
                          activeMembers.map((m) => [
                            m.id,
                            id === "amount"
                              ? String(
                                  shares.find((s) => s.memberId === m.id)
                                    ?.amountMinor ?? 0,
                                )
                              : "1",
                          ]),
                        ),
                      );
                    }}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <p className="subtle" style={{ marginBottom: 16 }}>
                {split === "weighted"
                  ? "Trọng số 2 nghĩa là chịu gấp đôi người có trọng số 1."
                  : split === "equal"
                    ? "Chia đều, phần đồng lẻ được phân bổ tự động."
                    : "Nhập phần chi chính xác của từng người."}
              </p>
              {activeMembers.map((m) => (
                <div className="row soft-row" key={m.id}>
                  <label className="check grow">
                    <input
                      type="checkbox"
                      checked={selected.includes(m.id)}
                      onChange={(e) =>
                        setSelected(
                          e.target.checked
                            ? [...selected, m.id]
                            : selected.filter((id) => id !== m.id),
                        )
                      }
                    />
                    <Avatar member={m} size="small" />
                    {m.name.split(" ")[0]}
                  </label>
                  {split !== "equal" && selected.includes(m.id) && (
                    <input
                      className="input share-input"
                      aria-label={`Phần chia ${m.name}`}
                      type="number"
                      min="0"
                      step="1"
                      value={values[m.id] ?? "1"}
                      onChange={(e) =>
                        setValues({ ...values, [m.id]: e.target.value })
                      }
                    />
                  )}
                  <span className="amount subtle">
                    {money(
                      shares.find((s) => s.memberId === m.id)?.amountMinor ?? 0,
                    )}
                  </span>
                </div>
              ))}
              {selected.length < activeMembers.length && (
                <Notice
                  title={`Không bao gồm ${activeMembers
                    .filter((m) => !selected.includes(m.id))
                    .map((m) => m.name)
                    .join(", ")}`}
                >
                  Những người này không chịu phần chi của khoản này.
                </Notice>
              )}
              <hr className="divider" />
              <div className="row between">
                <span>Tổng phần chịu</span>
                <span>{money(sharesTotal)}</span>
              </div>
              <ErrorText message={error} />
              <div className="form-footer">
                <Link
                  className="button secondary"
                  to={`/groups/${group.id}/expenses`}
                >
                  Hủy
                </Link>
                <Button type="submit" disabled={existing?.canceled}>
                  Lưu khoản chi
                </Button>
              </div>
            </Card>
          </div>
        </fieldset>
      </form>
    </>
  );
}
