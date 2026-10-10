import { randomUUID } from "node:crypto";
import type { ClientSession } from "mongodb";
import { transaction, type Database } from "../../database/client.js";
import type { Group, User } from "../../database/types.js";
import { canonical, hash } from "../../shared/crypto.js";
import { ensure } from "../../shared/errors.js";
import { memberOf } from "../../shared/permissions.js";

export async function authorizedGroup(
  db: Database,
  groupId: string,
  user: User,
  session?: ClientSession,
) {
  const group = await db.groups.findOne(
    { _id: groupId, "members.userId": user._id },
    { session },
  );
  ensure(group, 404, "GROUP_NOT_FOUND", "Không tìm thấy nhóm.");
  memberOf(group, user);
  return group;
}
export async function readLedger(
  db: Database,
  group: Group,
  session: ClientSession,
) {
  // Operations in one MongoDB transaction are intentionally sequential.
  const expenses = await db.expenses
    .find({ groupId: group._id }, { session })
    .toArray();
  const settlements = await db.settlements
    .find({ groupId: group._id }, { session })
    .toArray();
  return { group, expenses, settlements };
}
export async function snapshot(db: Database, groupId: string, user: User) {
  return transaction(db, async (session) =>
    readLedger(db, await authorizedGroup(db, groupId, user, session), session),
  );
}
export async function recordActivity(
  db: Database,
  session: ClientSession,
  groupId: string,
  user: User,
  action: string,
  entityId: string,
  details?: unknown,
) {
  await db.activity.insertOne(
    {
      _id: randomUUID(),
      groupId,
      actorId: user._id,
      action,
      entityId,
      at: new Date(),
      ...(details === undefined ? {} : { details }),
    },
    { session },
  );
}
export async function idempotent<T>(
  db: Database,
  user: User,
  key: string,
  operation: string,
  payload: unknown,
  work: (session: ClientSession) => Promise<T>,
): Promise<T> {
  const receiptId = hash(`${user._id}:${key}`);
  const payloadHash = hash(canonical(payload));
  const run = () =>
    transaction(db, async (session) => {
      const receipt = await db.receipts.findOne(
        { _id: receiptId },
        { session },
      );
      if (receipt) {
        ensure(
          receipt.operation === operation &&
            receipt.payloadHash === payloadHash,
          409,
          "IDEMPOTENCY_CONFLICT",
          "Khóa chống trùng đã được dùng cho yêu cầu khác.",
        );
        return receipt.result as T;
      }
      const result = await work(session);
      await db.receipts.insertOne(
        {
          _id: receiptId,
          userId: user._id,
          operation,
          payloadHash,
          result,
          createdAt: new Date(),
        },
        { session },
      );
      return result;
    });
  try {
    return await run();
  } catch (error) {
    // A simultaneous request may win the unique receipt insert. Retry against its committed result.
    if (
      (error as { code?: number }).code === 11000 &&
      (await db.receipts.findOne({ _id: receiptId }))
    )
      return run();
    throw error;
  }
}
export async function mutateGroup<T>(
  db: Database,
  user: User,
  groupId: string,
  key: string,
  operation: string,
  payload: unknown,
  work: (group: Group, session: ClientSession) => Promise<T>,
) {
  // Authorization is checked even when replaying a previously completed request.
  await authorizedGroup(db, groupId, user);
  return idempotent(db, user, key, operation, payload, async (session) => {
    const group = await authorizedGroup(db, groupId, user, session);
    const actor = memberOf(group, user);
    ensure(
      actor.role !== "viewer",
      403,
      "READ_ONLY",
      "Bạn chỉ có quyền xem nhóm.",
    );
    ensure(
      !group.archived || operation.endsWith(":reopen"),
      409,
      "GROUP_ARCHIVED",
      "Nhóm đã lưu trữ, cần mở lại trước khi thay đổi.",
    );
    // Every group write touches this document. Concurrent writes conflict and re-read on retry.
    await db.groups.updateOne(
      { _id: groupId },
      { $inc: { revision: 1 }, $set: { updatedAt: new Date() } },
      { session },
    );
    return work(group, session);
  });
}
export function checkVersion(group: Group, expected: number) {
  ensure(
    group.ledgerVersion === expected,
    409,
    "STALE_LEDGER",
    "Sổ đã thay đổi. Vui lòng tải lại và kiểm tra.",
  );
}
export async function bumpLedger(
  db: Database,
  group: Group,
  session: ClientSession,
) {
  await db.groups.updateOne(
    { _id: group._id },
    { $inc: { ledgerVersion: 1 } },
    { session },
  );
  return group.ledgerVersion + 1;
}
