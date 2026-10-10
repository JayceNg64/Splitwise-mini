import { readConfig } from "../config/env.js";
import { connect } from "./client.js";
import { ensureIndexes } from "./indexes.js";
try {
  const db = await connect(readConfig());
  try {
    await ensureIndexes(db);
    console.log("MongoDB indexes ready.");
  } finally {
    await db.client.close();
  }
} catch {
  console.error(
    "Index setup failed. Check configuration, permissions and existing duplicate data.",
  );
  process.exitCode = 1;
}
