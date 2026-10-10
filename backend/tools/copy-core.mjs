import { copyFile, mkdir } from "node:fs/promises";
// TypeScript resolves settlement.d.mts for types, so the runtime module needs an explicit copy.
const target = new URL("../dist/src/", import.meta.url);
await mkdir(target, { recursive: true });
await copyFile(
  new URL("../../src/settlement.mjs", import.meta.url),
  new URL("settlement.mjs", target),
);
