export type Allocation = { memberId: string; amountMinor: number };
export type Balance = { memberId: string; balanceMinor: number };
export type Transfer = { from: string; to: string; amountMinor: number };
export type Settlement = Transfer & {
  id: string;
  status: "pending" | "confirmed" | "rejected";
};
export type Ledger = {
  memberIds: string[];
  expenses: {
    id: string;
    amountMinor: number;
    payers: Allocation[];
    shares: Allocation[];
  }[];
  settlements?: Settlement[];
};
export type Plan = {
  mode: string;
  transfers: Transfer[];
  transactionCount: number;
  optimal: boolean;
  optimalityScope: "group" | "selected-collector";
  method: string;
  proof: string;
  lowerBound: number;
  activeMembers: number;
  collectorId?: string;
  pairedMembers?: number;
  remainingMembers?: number;
  collector?: {
    balanceMinor: number;
    receiveMinor: number;
    sendMinor: number;
    fundingRequiredMinor: number;
    keepMinor: number;
  };
  phases?: { phase: "collect" | "distribute"; transfers: Transfer[] }[];
};
export const MAX_EXACT_MEMBERS: number;
export function splitEqual(
  amountMinor: number,
  participantIds: string[],
): Allocation[];
export function splitWeighted(
  amountMinor: number,
  participants: { memberId: string; weight: number }[],
): Allocation[];
export function calculateBalances(ledger: Ledger): Balance[];
export function optimizeSettlements(
  balances: Balance[],
  options?: { exactLimit?: number; preprocess?: boolean },
): Plan;
export function collectSettlements(
  balances: Balance[],
  options: { collectorId: string },
): Plan;
export function suggestSettlements(
  balances: Balance[],
  options?: {
    mode?: "min-transfers" | "collector";
    collectorId?: string;
    exactLimit?: number;
    preprocess?: boolean;
  },
): Plan;
