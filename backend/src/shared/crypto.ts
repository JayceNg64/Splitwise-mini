import { createHash, createHmac, randomBytes } from "node:crypto";
export const token = () => randomBytes(32).toString("base64url");
export const hash = (value: string) =>
  createHash("sha256").update(value).digest("hex");
export const otpHash = (
  secret: string,
  email: string,
  challenge: string,
  code: string,
) =>
  createHmac("sha256", secret)
    .update(`${email}:${challenge}:${code}`)
    .digest("hex");
// Stable object ordering makes retries independent of JSON key order.
export function canonical(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(canonical).join(",")}]`;
  if (value !== null && typeof value === "object")
    return `{${Object.entries(value)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([k, v]) => `${JSON.stringify(k)}:${canonical(v)}`)
      .join(",")}}`;
  return JSON.stringify(value) ?? "null";
}
