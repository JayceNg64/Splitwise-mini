import { createApp } from "./app.js";
import { readConfig } from "./config/env.js";
import { connect } from "./database/client.js";
import { ensureIndexes } from "./database/indexes.js";
import { createMailer } from "./integrations/email.js";
async function main() {
  const config = readConfig();
  const db = await connect(config);
  try {
    await ensureIndexes(db);
  } catch (error) {
    await db.client.close();
    throw error;
  }
  const server = createApp(db, config, createMailer(config)).listen(
    config.PORT,
    config.HOST,
    () => {
      console.log(`Backend: http://${config.HOST}:${config.PORT}/api`);
      if (config.MAIL_MODE === "file")
        console.log("Development email: .local/mail/ (no real email sent).");
    },
  );
  server.on("error", async () => {
    console.error("HTTP server could not start. Check HOST/PORT.");
    await db.client.close();
    process.exitCode = 1;
  });
  let closing = false;
  const close = () => {
    if (closing) return;
    closing = true;
    const timeout = setTimeout(() => {
      console.error("Shutdown timed out");
      process.exit(1);
    }, 10000).unref();
    server.close(() => {
      void db.client.close().finally(() => {
        clearTimeout(timeout);
        process.exitCode = 0;
      });
    });
  };
  process.on("SIGINT", close);
  process.on("SIGTERM", close);
}
main().catch((error) => {
  // Environment validation only includes field names/messages, never values.
  console.error(
    error instanceof Error && error.message.startsWith("Invalid environment:")
      ? error.message
      : "Backend startup failed. Check MongoDB URI, network access, database permissions and replica set configuration.",
  );
  process.exitCode = 1;
});
