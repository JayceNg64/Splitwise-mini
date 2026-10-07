export type Member = {
  id: string;
  name: string;
  email: string;
  role: "owner" | "admin" | "member";
};
export type Allocation = { memberId: string; amountMinor: number };
export type Expense = {
  id: string;
  title: string;
  amountMinor: number;
  date: string;
  category: string;
  payers: Allocation[];
  shares: Allocation[];
  split: "equal" | "amount" | "weighted";
  weights?: Record<string, number>;
  canceled?: boolean;
  history: string[];
};
export type Settlement = {
  id: string;
  from: string;
  to: string;
  amountMinor: number;
  date: string;
  note: string;
  status: "pending" | "confirmed" | "rejected";
  ledgerVersion: number;
  reason?: string;
  attachment?: { name: string; data: string };
};
export type Group = {
  id: string;
  name: string;
  kind: string;
  currency: "VND";
  members: Member[];
  expenses: Expense[];
  settlements: Settlement[];
  version: number;
  activity: string[];
};
export type DemoState = {
  schema: 1;
  groups: Group[];
  selectedGroupId: string;
  actorId: string;
};
