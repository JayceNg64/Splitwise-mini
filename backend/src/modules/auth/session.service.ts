import type { ClientSession } from "mongodb";
import type { Database } from "../../database/client.js";
import type { User } from "../../database/types.js";
import { hash, token } from "../../shared/crypto.js";
import { publicDoc } from "../../shared/serialize.js";
export async function issueSession(
  db: Database,
  user: User,
  session: ClientSession,
) {
  const accessToken = token(),
    expiresAt = new Date(Date.now() + 7 * 86400000);
  await db.sessions.insertOne(
    {
      _id: hash(accessToken),
      userId: user._id,
      createdAt: new Date(),
      expiresAt,
    },
    { session },
  );
  return { accessToken, expiresAt, user: publicDoc(user) };
}
