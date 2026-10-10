import { randomUUID } from "node:crypto";
import type { z } from "zod";
import type { ClientSession } from "mongodb";
import type { Database } from "../../database/client.js";
import type {
  Expense,
  ExpenseData,
  Group,
  User,
} from "../../database/types.js";
import { ensure } from "../../shared/errors.js";
import { memberOf } from "../../shared/permissions.js";
import { canonical } from "../../shared/crypto.js";
import { publicDoc } from "../../shared/serialize.js";
import {
  balancesOf,
  splitEqual,
  splitWeighted,
} from "../../shared/settlement-core.js";
import {
  bumpLedger,
  checkVersion,
  mutateGroup,
  readLedger,
  recordActivity,
} from "../groups/groups.repository.js";
import type { expenseSchema } from "./expenses.schema.js";

function canEdit(group: Group, user: User, expense: Expense) {
  memberOf(group, user);
  ensure(
    expense.createdBy === user._id,
    403,
    "FORBIDDEN",
    "Chỉ người tạo được sửa/hủy khoản chi của mình.",
  );
  ensure(!expense.canceled, 409, "EXPENSE_CANCELED", "Khoản chi đã hủy.");
}
const dataOf = (e: Expense): ExpenseData => ({
  title: e.title,
  amountMinor: e.amountMinor,
  date: e.date,
  category: e.category,
  payers: e.payers,
  shares: e.shares,
  split: e.split,
  ...(e.weights ? { weights: e.weights } : {}),
});
const finances = (e: ExpenseData) =>
  canonical({
    amount: e.amountMinor,
    payers: [...e.payers].sort((a, b) => a.memberId.localeCompare(b.memberId)),
    shares: [...e.shares].sort((a, b) => a.memberId.localeCompare(b.memberId)),
  });
export function expenseService(db: Database) {
  async function persist(
    group: Group,
    user: User,
    session: ClientSession,
    expense: Expense,
    previous: Expense | null,
    action: string,
    apply: boolean,
  ) {
    if (apply) {
      const ledger = await readLedger(db, group, session);
      balancesOf(
        group,
        [...ledger.expenses.filter((e) => e._id !== expense._id), expense],
        ledger.settlements,
      );
    }
    await db.expenses.replaceOne(
      { _id: expense._id, groupId: group._id },
      expense,
      { session, upsert: true },
    );
    const ledgerVersion = apply
      ? await bumpLedger(db, group, session)
      : group.ledgerVersion;
    await recordActivity(db, session, group._id, user, action, expense._id, {
      before: previous,
      after: expense,
    });
    return { expense: publicDoc(expense), ledgerVersion };
  }
  return {
    async save(
      user: User,
      groupId: string,
      key: string,
      input: z.infer<typeof expenseSchema>,
      expenseId?: string,
    ) {
      return mutateGroup(
        db,
        user,
        groupId,
        key,
        `groups:${groupId}:expenses:${expenseId ?? "create"}`,
        input,
        async (group, session) => {
          checkVersion(group, input.expectedVersion);
          const previous = expenseId
            ? await db.expenses.findOne(
                { _id: expenseId, groupId },
                { session },
              )
            : null;
          if (expenseId) {
            ensure(
              previous,
              404,
              "EXPENSE_NOT_FOUND",
              "Không tìm thấy khoản chi.",
            );
            canEdit(group, user, previous);
          }
          ensure(
            previous?.proposal?.status !== "pending",
            409,
            "PROPOSAL_PENDING",
            "Hãy rút đề xuất đang chờ trước khi sửa lại.",
          );
          const actor = memberOf(group, user);
          ensure(
            input.payers.some((p) => p.memberId === actor.id),
            403,
            "CREATOR_NOT_PAYER",
            "Người tạo phải là một người trả tiền.",
          );
          ensure(
            input.payers.every((p) => p.amountMinor > 0),
            400,
            "INVALID_PAYER",
            "Số tiền mỗi người trả phải dương.",
          );
          const shares =
            input.split === "equal"
              ? splitEqual(input.amountMinor, input.participantIds)
              : input.split === "weighted"
                ? splitWeighted(input.amountMinor, input.weights)
                : input.shares;
          ensure(
            [...input.payers, ...shares].every((p) =>
              group.members.some(
                (m) =>
                  m.id === p.memberId && !m.inactive && m.role !== "viewer",
              ),
            ),
            400,
            "INACTIVE_MEMBER",
            "Không chọn người chỉ xem hoặc thành viên đã ngừng hoạt động.",
          );
          const data: ExpenseData = {
            title: input.title,
            amountMinor: input.amountMinor,
            date: input.date,
            category: input.category,
            payers: input.payers,
            shares,
            split: input.split,
            ...(input.split === "weighted" ? { weights: input.weights } : {}),
          };
          // Validate the complete proposed invoice even while it has no ledger effect.
          balancesOf(
            group,
            [
              {
                ...data,
                _id: "validation",
                groupId,
                createdBy: user._id,
                createdAt: new Date(),
                updatedAt: new Date(),
                canceled: false,
              },
            ],
            [],
          );
          const financial =
            !previous || finances(dataOf(previous)) !== finances(data);
          if (previous)
            ensure(
              input.reason?.trim(),
              400,
              "REASON_REQUIRED",
              "Nhập lý do sửa khoản chi.",
            );
          const required = [
            ...new Set([
              ...input.payers.map((p) => p.memberId),
              ...(previous && previous.effective !== false && financial
                ? previous.payers.map((p) => p.memberId)
                : []),
            ]),
          ];
          const approved = [actor.id];
          const apply =
            (!financial && previous?.effective !== false) ||
            required.every((id) => approved.includes(id));
          const revision = (previous?.revision ?? 0) + 1;
          const expense: Expense = {
            ...(previous ?? {}),
            ...(apply || !previous || previous.effective === false
              ? data
              : dataOf(previous)),
            _id: previous?._id ?? randomUUID(),
            groupId,
            canceled: false,
            effective:
              apply || (previous ? previous.effective !== false : false),
            revision,
            createdBy: previous?.createdBy ?? user._id,
            createdAt: previous?.createdAt ?? new Date(),
            updatedAt: new Date(),
            proposal: {
              kind: previous ? "edit" : "create",
              revision,
              status: apply ? "approved" : "pending",
              required,
              approved,
              reason: input.reason ?? "Tạo khoản chi",
              data,
            },
          };
          if (!data.weights && apply) delete expense.weights;
          return persist(
            group,
            user,
            session,
            expense,
            previous,
            apply
              ? previous
                ? "expense.updated"
                : "expense.created"
              : "expense.proposed",
            apply,
          );
        },
      );
    },
    async cancel(
      user: User,
      groupId: string,
      expenseId: string,
      key: string,
      expectedVersion: number,
      reason: string,
    ) {
      return mutateGroup(
        db,
        user,
        groupId,
        key,
        `groups:${groupId}:expenses:${expenseId}:cancel`,
        { expectedVersion, reason },
        async (group, session) => {
          checkVersion(group, expectedVersion);
          const old = await db.expenses.findOne(
            { _id: expenseId, groupId },
            { session },
          );
          ensure(old, 404, "EXPENSE_NOT_FOUND", "Không tìm thấy khoản chi.");
          canEdit(group, user, old);
          ensure(reason.trim(), 400, "REASON_REQUIRED", "Nhập lý do hủy.");
          const required =
            old.effective === false
              ? [memberOf(group, user).id]
              : old.payers.map((p) => p.memberId);
          const approved = [memberOf(group, user).id],
            apply = required.every((id) => approved.includes(id));
          const revision = (old.revision ?? 0) + 1;
          const expense: Expense = {
            ...old,
            revision,
            canceled: apply,
            updatedAt: new Date(),
            proposal: {
              kind: "cancel",
              revision,
              required,
              approved,
              status: apply ? "approved" : "pending",
              reason,
              data: dataOf(old),
            },
          };
          const result = await persist(
            group,
            user,
            session,
            expense,
            old,
            apply ? "expense.canceled" : "expense.cancel_proposed",
            apply && old.effective !== false,
          );
          return { ...result, id: expenseId, canceled: apply };
        },
      );
    },
    async decide(
      user: User,
      groupId: string,
      expenseId: string,
      key: string,
      input: {
        revision: number;
        decision: "approve" | "reject" | "withdraw";
        reason?: string;
      },
    ) {
      return mutateGroup(
        db,
        user,
        groupId,
        key,
        `groups:${groupId}:expenses:${expenseId}:decision`,
        input,
        async (group, session) => {
          const old = await db.expenses.findOne(
            { _id: expenseId, groupId },
            { session },
          );
          ensure(old, 404, "EXPENSE_NOT_FOUND", "Không tìm thấy khoản chi.");
          const proposal = old.proposal;
          ensure(
            proposal?.status === "pending" &&
              proposal.revision === input.revision,
            409,
            "STALE_PROPOSAL",
            "Đề xuất đã thay đổi hoặc được xử lý.",
          );
          const actor = memberOf(group, user);
          if (input.decision === "withdraw")
            ensure(
              old.createdBy === user._id,
              403,
              "FORBIDDEN",
              "Chỉ người tạo được rút đề xuất.",
            );
          else
            ensure(
              proposal.required.includes(actor.id) &&
                !proposal.approved.includes(actor.id),
              403,
              "FORBIDDEN",
              "Bạn không có lượt xác nhận ở phiên bản này.",
            );
          if (input.decision !== "approve")
            ensure(input.reason?.trim(), 400, "REASON_REQUIRED", "Nhập lý do.");
          const next = structuredClone(old),
            p = next.proposal!;
          if (input.decision === "approve") p.approved.push(actor.id);
          else {
            p.status = input.decision === "reject" ? "rejected" : "withdrawn";
            p.rejectedBy = actor.id;
            p.rejectionReason = input.reason;
          }
          const apply =
            input.decision === "approve" &&
            p.required.every((id) => p.approved.includes(id));
          if (apply) {
            p.status = "approved";
            if (p.kind === "cancel") next.canceled = true;
            else {
              Object.assign(next, p.data);
              if (!p.data.weights) delete next.weights;
              next.effective = true;
            }
          }
          next.updatedAt = new Date();
          return persist(
            group,
            user,
            session,
            next,
            old,
            `expense.proposal_${input.decision}`,
            apply,
          );
        },
      );
    },
  };
}
