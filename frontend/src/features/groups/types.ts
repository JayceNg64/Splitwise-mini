export type Member = {
  userId?: string;
  id: string;
  name: string;
  email: string;
  role: "owner" | "admin" | "member" | "viewer";
  inactive?: boolean;
};
export type Allocation = { memberId: string; amountMinor: number };
export type Expense = {
  effective?: boolean;
  revision?: number;
  proposal?: {
    kind: "create" | "edit" | "cancel";
    revision: number;
    status: "pending" | "approved" | "rejected" | "withdrawn";
    required: string[];
    approved: string[];
    reason: string;
    rejectionReason?: string;
    data: {
      title: string;
      amountMinor: number;
      payers: Allocation[];
      shares: Allocation[];
    };
  };
  createdBy?: string;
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
  attachmentId?: string;
  id: string;
  from: string;
  to: string;
  amountMinor: number;
  date: string;
  note: string;
  status: "pending" | "confirmed" | "rejected" | "canceled";
  adjusted?: boolean;
  adjustment?: {
    id: string;
    requestedBy: string;
    reason: string;
    status: "pending" | "approved" | "rejected" | "withdrawn";
    resolutionReason?: string;
  };
  ledgerVersion: number;
  reason?: string;
  attachment?: { name: string; data: string };
};
export type Group = {
  revision?: number;
  archived?: boolean;
  description?: string;
  id: string;
  name: string;
  kind: string;
  currency: "VND";
  members: Member[];
  expenses: Expense[];
  settlements: Settlement[];
  version: number;
  activity: string[];
  activityEntries?: import("./api").Activity[];
};
export type DemoState = {
  schema: 1;
  groups: Group[];
  selectedGroupId: string;
  actorId: string;
};
