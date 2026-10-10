import { z } from "zod";
import type { Database } from "../../database/client.js";
import type { User } from "../../database/types.js";
import { ensure } from "../../shared/errors.js";
import { date, id } from "../../shared/schema.js";
import { publicDoc } from "../../shared/serialize.js";
import { balancesOf } from "../../shared/settlement-core.js";
import { snapshot } from "../groups/groups.repository.js";
export const reportSchema = z
  .object({
    from: date.optional(),
    to: date.optional(),
    kind: z.enum(["all", "expenses", "settlements"]).optional(),
    category: z.string().trim().max(120).optional(),
    memberId: id.optional(),
    expectedRevision: z.coerce.number().int().positive().optional(),
  })
  .strict()
  .refine((v) => !v.from || !v.to || v.from <= v.to, "from must not exceed to");
// Totals may exceed Number.MAX_SAFE_INTEGER even when every individual expense is safe.
const sum = (rows: { amountMinor: number }[]) =>
  rows.reduce((n, row) => n + BigInt(row.amountMinor), 0n).toString();
export async function report(
  db: Database,
  groupId: string,
  user: User,
  filter: z.infer<typeof reportSchema>,
) {
  const ledger = await snapshot(db, groupId, user);
  ensure(
    filter.expectedRevision === undefined ||
      filter.expectedRevision === ledger.group.revision,
    409,
    "STALE_REPORT",
    "Dữ liệu đã đổi. Tải lại báo cáo trước khi xuất.",
  );
  const inRange = (value: string) =>
    (!filter.from || value >= filter.from) &&
    (!filter.to || value <= filter.to);
  const expenses = ledger.expenses
    .filter(
      (e) =>
        inRange(e.date) &&
        (!filter.category || e.category === filter.category) &&
        (!filter.memberId ||
          [...e.payers, ...e.shares].some(
            (p) => p.memberId === filter.memberId,
          )),
    )
    .sort((a, b) => b.date.localeCompare(a.date) || a._id.localeCompare(b._id));
  const settlements = ledger.settlements
    .filter(
      (s) =>
        inRange(s.date) &&
        (!filter.memberId ||
          s.from === filter.memberId ||
          s.to === filter.memberId),
    )
    .sort((a, b) => b.date.localeCompare(a.date) || a._id.localeCompare(b._id));
  const active = expenses.filter((e) => !e.canceled && e.effective !== false);
  return {
    groupId,
    groupName: ledger.group.name,
    currency: ledger.group.currency,
    generatedAt: new Date().toISOString(),
    revision: ledger.group.revision,
    memberShares: ledger.group.members.map((m) => ({
      memberId: m.id,
      name: m.name,
      amountMinor: active
        .reduce(
          (sum, e) =>
            sum +
            BigInt(e.shares.find((p) => p.memberId === m.id)?.amountMinor ?? 0),
          0n,
        )
        .toString(),
    })),
    ledgerVersion: ledger.group.ledgerVersion,
    filter,
    totalExpenseMinor: sum(active),
    totalConfirmedSettlementMinor: sum(
      settlements.filter((s) => s.status === "confirmed" && !s.adjusted),
    ),
    expenseCount: active.length,
    canceledExpenseCount: expenses.filter((e) => e.canceled).length,
    pendingExpenseCount: expenses.filter(
      (e) => e.effective === false && !e.canceled,
    ).length,
    byCategory: [...new Set(active.map((e) => e.category))]
      .sort()
      .map((category) => ({
        category,
        amountMinor: sum(active.filter((e) => e.category === category)),
      })),
    currentBalances: balancesOf(
      ledger.group,
      ledger.expenses,
      ledger.settlements,
    ),
    expenses: expenses.map(publicDoc),
    settlements: settlements.map(publicDoc),
  };
}
export function csvCell(value: unknown) {
  let text = String(value ?? "");
  if (/^[\s]*[=+\-@]/.test(text) || /^[\t\r\n]/.test(text)) text = `'${text}`;
  return `"${text.replaceAll('"', '""')}"`;
}
export function reportCsv(data: Awaited<ReturnType<typeof report>>) {
  const metadata = [
    data.groupName,
    data.currency,
    data.generatedAt,
    data.ledgerVersion,
    data.revision,
    JSON.stringify(data.filter),
  ];
  const rows: unknown[][] = [
    [
      "type",
      "id",
      "date",
      "description",
      "amountMinor",
      "status",
      "from",
      "to",
      "category",
      "payers",
      "shares",
      "group",
      "currency",
      "exportedAt",
      "ledgerVersion",
      "revision",
      "filter",
    ],
  ];
  for (const e of data.filter.kind === "settlements" ? [] : data.expenses)
    rows.push([
      "expense",
      e.id,
      e.date,
      e.title,
      e.amountMinor,
      e.canceled
        ? "canceled"
        : e.effective === false
          ? (e.proposal?.status ?? "pending")
          : "active",
      "",
      "",
      e.category,
      JSON.stringify(e.payers),
      JSON.stringify(e.shares),
      ...metadata,
    ]);
  for (const s of data.filter.kind === "expenses" ? [] : data.settlements)
    rows.push([
      "settlement",
      s.id,
      s.date,
      s.note,
      s.amountMinor,
      s.adjusted ? "adjusted" : s.status,
      s.from,
      s.to,
      "",
      "",
      "",
      ...metadata,
    ]);
  if (rows.length === 1)
    rows.push(["scope", "", "", "", "", "", "", "", "", "", "", ...metadata]);
  return "\uFEFF" + rows.map((row) => row.map(csvCell).join(",")).join("\r\n");
}
