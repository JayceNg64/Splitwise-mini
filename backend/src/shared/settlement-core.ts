import {
  calculateBalances,
  suggestSettlements,
  splitEqual,
  splitWeighted,
} from "../../../src/settlement.mjs";
import type { Expense, Group, Settlement } from "../database/types.js";
export { suggestSettlements, splitEqual, splitWeighted };
export function balancesOf(
  group: Group,
  expenses: Expense[],
  settlements: Settlement[],
) {
  return calculateBalances({
    memberIds: group.members.map((m) => m.id),
    expenses: expenses
      .filter((e) => !e.canceled && e.effective !== false)
      .map((e) => ({ ...e, id: e._id })),
    settlements: settlements
      .filter((s) => !s.adjusted && s.status === "confirmed")
      .map((s) => ({ ...s, id: s._id, status: "confirmed" as const })),
  });
}
