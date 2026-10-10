import type { Allocation } from "../../../src/settlement.mjs";
export type User = {
  guest?: boolean;
  _id: string;
  email: string;
  name: string;
  createdAt: Date;
};
export type Member = {
  accessLinkId?: string;
  id: string;
  userId?: string;
  name: string;
  email: string;
  role: "owner" | "admin" | "member" | "viewer";
  inactive?: boolean;
};
export type Group = {
  _id: string;
  name: string;
  kind: string;
  description?: string;
  archived?: boolean;
  currency: "VND";
  members: Member[];
  ledgerVersion: number;
  revision: number;
  createdAt: Date;
  updatedAt: Date;
};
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
    rejectedBy?: string;
    rejectionReason?: string;
    data: ExpenseData;
  };
  _id: string;
  groupId: string;
  title: string;
  amountMinor: number;
  date: string;
  category: string;
  payers: Allocation[];
  shares: Allocation[];
  split: "equal" | "amount" | "weighted";
  weights?: { memberId: string; weight: number }[];
  canceled: boolean;
  createdBy: string;
  createdAt: Date;
  updatedAt: Date;
};
export type ExpenseData = Pick<
  Expense,
  | "title"
  | "amountMinor"
  | "date"
  | "category"
  | "payers"
  | "shares"
  | "split"
  | "weights"
>;
export type Settlement = {
  _id: string;
  groupId: string;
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
    at: Date;
    resolvedAt?: Date;
    resolvedBy?: string;
    resolutionReason?: string;
  };
  ledgerVersion: number;
  createdBy: string;
  createdAt: Date;
  resolvedBy?: string;
  resolvedAt?: Date;
  reviewedVersion?: number;
  reason?: string;
  attachmentId?: string;
};
export type Invitation = {
  _id: string;
  groupId: string;
  memberId?: string;
  email: string;
  tokenHash: string;
  expiresAt: Date;
  status: "pending" | "accepted" | "revoked";
  createdBy: string;
  createdAt: Date;
  acceptedBy?: string;
  acceptedAt?: Date;
};
export type Activity = {
  _id: string;
  groupId: string;
  actorId: string;
  action: string;
  entityId: string;
  at: Date;
  details?: unknown;
};
export type Otp = {
  _id: string;
  challenge: string;
  codeHash: string;
  attempts: number;
  expiresAt: Date;
  resendAt: Date;
};
export type Session = {
  _id: string;
  userId: string;
  expiresAt: Date;
  createdAt: Date;
};
export type Receipt = {
  _id: string;
  userId: string;
  operation: string;
  payloadHash: string;
  result: unknown;
  createdAt: Date;
};
export type Attachment = {
  _id: string;
  groupId: string;
  createdBy: string;
  name: string;
  mimeType: string;
  data: import("mongodb").Binary;
  createdAt: Date;
};
