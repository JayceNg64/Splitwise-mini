import type { Database } from "./client.js";
export async function ensureIndexes(db: Database) {
  await db.users.createIndex({ email: 1 }, { unique: true });
  await db.groups.createIndex({ "members.userId": 1, createdAt: -1 });
  await db.expenses.createIndex({ groupId: 1, date: -1, _id: 1 });
  await db.settlements.createIndex({ groupId: 1, status: 1, date: -1 });
  // Week 3 permits distinct real transfers while other declarations are pending.
  const settlementExists = await db.db
    .listCollections({ name: "settlements" })
    .hasNext();
  if (
    settlementExists &&
    (await db.settlements.listIndexes().toArray()).some(
      (i) => i.name === "one_pending_per_sender",
    )
  )
    await db.settlements.dropIndex("one_pending_per_sender");
  await db.settlements.createIndex({ groupId: 1, from: 1, status: 1 });
  await db.invitations.createIndex({ tokenHash: 1 }, { unique: true });
  await db.invitations.createIndex({ groupId: 1, email: 1, status: 1 });
  await db.activity.createIndex({ groupId: 1, at: -1 });
  await db.otps.createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 });
  await db.sessions.createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 });
  await db.db
    .collection("oauth_states")
    .createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 });
  await db.attachments.createIndex({ groupId: 1 });
}
