import { z } from "zod";
export const id = z.string().uuid();
export const email = z.string().trim().toLowerCase().email().max(254);
export const name = z.string().trim().min(1).max(120);
export const money = z.number().int().min(0).max(Number.MAX_SAFE_INTEGER);
export const positiveMoney = money.refine(
  (v) => v > 0,
  "Amount must be positive",
);
export const version = z.number().int().min(1).max(Number.MAX_SAFE_INTEGER);
export const date = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .refine((v) => {
    const d = new Date(`${v}T00:00:00Z`);
    return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === v;
  }, "Invalid calendar date");
export const pagination = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(30),
  offset: z.coerce.number().int().min(0).max(100000).default(0),
});
export const versionBody = z.object({ expectedVersion: version }).strict();
