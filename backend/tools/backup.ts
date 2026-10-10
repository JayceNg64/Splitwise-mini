import { readFile, writeFile, mkdir } from "node:fs/promises";
import { resolve } from "node:path";
import { readConfig } from "../src/config/env.js";
import { connect } from "../src/database/client.js";
import { backupDatabase, restoreDatabase } from "../src/database/backup.js";
import { ensureIndexes } from "../src/database/indexes.js";
const key = process.env.BACKUP_KEY ?? "",
  mode = process.argv[2];
if (!/^[a-fA-F0-9]{64}$/.test(key))
  throw new Error(
    "Configure BACKUP_KEY with 64 hex characters; keep it separately from backup files.",
  );
const config = readConfig(),
  db = await connect(config);
try {
  if (mode === "backup") {
    const directory = resolve(".local/backups");
    await mkdir(directory, { recursive: true });
    const file = resolve(
      directory,
      `${new Date().toISOString().replaceAll(":", "-")}.swmb`,
    );
    await writeFile(file, await backupDatabase(db, key), { flag: "wx" });
    console.log(`Encrypted backup saved: ${file}`);
  } else if (mode === "restore") {
    const file = process.argv[3],
      name = process.argv[4];
    if (!file || !name)
      throw new Error(
        "Usage: npm run db:restore -- file.swmb splitwise_restore_NAME",
      );
    const target = db.client.db(name);
    const result = await restoreDatabase(
      target,
      await readFile(resolve(file)),
      key,
    );
    const restored = await connect({ ...config, MONGODB_DB: name });
    try {
      await ensureIndexes(restored);
    } finally {
      await restored.client.close();
    }
    console.log(
      `Restored ${result.collections} collections to ${name}; source database unchanged.`,
    );
  } else throw new Error("Expected backup or restore");
} finally {
  await db.client.close();
}
