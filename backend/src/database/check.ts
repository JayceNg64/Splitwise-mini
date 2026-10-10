import { readConfig } from "../config/env.js";
import { connect } from "./client.js";
try {
  const db = await connect(readConfig());
  try {
    await db.db.command({ ping: 1 });
    console.log("MongoDB connection OK; transactions supported.");
  } finally {
    await db.client.close();
  }
} catch {
  console.error(
    "MongoDB check failed. Check .env, database user, IP access list and replica set.",
  );
  process.exitCode = 1;
}
