import { MongoClient, type ClientSession, type Db } from "mongodb";
import type { Config } from "../config/env.js";
import type {
  Activity,
  Attachment,
  Expense,
  Group,
  Invitation,
  Otp,
  Receipt,
  Session,
  Settlement,
  User,
} from "./types.js";

export function collections(db: Db) {
  return {
    users: db.collection<User>("users"),
    groups: db.collection<Group>("groups"),
    expenses: db.collection<Expense>("expenses"),
    settlements: db.collection<Settlement>("settlements"),
    invitations: db.collection<Invitation>("invitations"),
    activity: db.collection<Activity>("activity"),
    otps: db.collection<Otp>("otps"),
    sessions: db.collection<Session>("sessions"),
    receipts: db.collection<Receipt>("idempotency_receipts"),
    attachments: db.collection<Attachment>("attachments"),
  };
}
export type Database = ReturnType<typeof collections> & {
  client: MongoClient;
  db: Db;
};
export async function transaction<T>(
  database: Database,
  fn: (session: ClientSession) => Promise<T>,
): Promise<T> {
  const session = database.client.startSession();
  try {
    return await session.withTransaction(() => fn(session), {
      readConcern: { level: "snapshot" },
      writeConcern: { w: "majority" },
      readPreference: "primary",
      maxCommitTimeMS: 10000,
    });
  } finally {
    await session.endSession();
  }
}
export async function connect(
  config: Pick<Config, "MONGODB_URI" | "MONGODB_DB">,
): Promise<Database> {
  const client = new MongoClient(config.MONGODB_URI, {
    serverSelectionTimeoutMS: 10000,
    maxPoolSize: 20,
  });
  try {
    await client.connect();
    const db = client.db(config.MONGODB_DB);
    const hello = await db.admin().command({ hello: 1 });
    if (!hello.setName && hello.msg !== "isdbgrid")
      throw new Error(
        "MongoDB must be a replica set (Atlas supported) to use transactions.",
      );
    return { client, db, ...collections(db) };
  } catch (error) {
    await client.close();
    throw error;
  }
}
