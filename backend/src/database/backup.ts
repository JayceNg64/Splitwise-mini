import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
import { BSON, type Db } from "mongodb";
import { transaction, type Database } from "./client.js";

function keyOf(key: string) {
  if (!/^[a-fA-F0-9]{64}$/.test(key))
    throw new Error("BACKUP_KEY must contain 64 hex characters");
  return Buffer.from(key, "hex");
}
export async function backupDatabase(db: Database, key: string) {
  const encryptionKey = keyOf(key);
  const names = (await db.db.listCollections({}, { nameOnly: true }).toArray())
    .map((c) => c.name)
    .filter((n) => !n.startsWith("system."));
  const collections = await transaction(db, async (session) => {
    const result: Record<string, string> = {};
    for (const name of names)
      result[name] = Buffer.from(
        BSON.serialize({
          documents: await db.db
            .collection(name)
            .find({}, { session })
            .toArray(),
        }),
      ).toString("base64");
    return result;
  });
  const payload = Buffer.from(
    JSON.stringify({
      format: 1,
      createdAt: new Date().toISOString(),
      collections,
    }),
  );
  const iv = randomBytes(12),
    cipher = createCipheriv("aes-256-gcm", encryptionKey, iv);
  const encrypted = Buffer.concat([cipher.update(payload), cipher.final()]);
  return Buffer.concat([
    Buffer.from("SWMB1"),
    iv,
    cipher.getAuthTag(),
    encrypted,
  ]);
}
export async function restoreDatabase(
  target: Db,
  encrypted: Buffer,
  key: string,
) {
  if (
    !target.databaseName.startsWith("splitwise_restore_") &&
    !target.databaseName.startsWith("splitwise_test_restore_")
  )
    throw new Error("Restore requires a new splitwise_restore_ database");
  if ((await target.listCollections({}, { nameOnly: true }).toArray()).length)
    throw new Error("Restore target must be empty");
  if (encrypted.subarray(0, 5).toString() !== "SWMB1")
    throw new Error("Unsupported backup format");
  const cipher = createDecipheriv(
    "aes-256-gcm",
    keyOf(key),
    encrypted.subarray(5, 17),
  );
  cipher.setAuthTag(encrypted.subarray(17, 33));
  const payload = JSON.parse(
    Buffer.concat([
      cipher.update(encrypted.subarray(33)),
      cipher.final(),
    ]).toString(),
  );
  if (payload.format !== 1) throw new Error("Unsupported backup version");
  // Verify the entire authenticated payload and BSON before making any writes.
  const collections = Object.entries(
    payload.collections as Record<string, string>,
  ).map(([name, value]) => ({
    name,
    documents: BSON.deserialize(Buffer.from(value, "base64")).documents,
  }));
  for (const { name, documents } of collections) {
    await target.createCollection(name);
    if (documents.length) await target.collection(name).insertMany(documents);
  }
  return { createdAt: payload.createdAt, collections: collections.length };
}
