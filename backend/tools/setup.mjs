import { readFile, writeFile } from "node:fs/promises";
import { randomBytes } from "node:crypto";
const template = await readFile(
  new URL("../.env.example", import.meta.url),
  "utf8",
);
const contents = template.replace(
  "replace-with-at-least-32-random-characters",
  randomBytes(32).toString("hex"),
);
try {
  await writeFile(new URL("../.env", import.meta.url), contents, {
    flag: "wx",
    mode: 0o600,
  });
  console.log(
    "Created backend/.env with a random AUTH_SECRET. Set MONGODB_URI to your Atlas connection string.",
  );
} catch (error) {
  if (error.code !== "EEXIST") throw error;
  console.log("backend/.env already exists; no changes made.");
}
