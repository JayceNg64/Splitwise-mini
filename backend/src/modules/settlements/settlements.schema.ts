import { z } from "zod";
import { date, id, positiveMoney, version } from "../../shared/schema.js";
export const settlementSchema = z
  .object({
    from: id,
    to: id,
    amountMinor: positiveMoney,
    date,
    note: z.string().trim().max(1000).default(""),
    ledgerVersion: version,
    attachmentId: id.optional(),
    acknowledgeDuplicate: z.boolean().optional(),
    acknowledgeOverpayment: z.boolean().optional(),
  })
  .strict();
export const confirmSchema = z.object({ reviewedVersion: version }).strict();
export const rejectSchema = z
  .object({ reason: z.string().trim().min(1).max(1000) })
  .strict();
export const planSchema = z.discriminatedUnion("mode", [
  z.object({ mode: z.literal("min-transfers") }).strict(),
  z.object({ mode: z.literal("collector"), collectorId: id }).strict(),
]);
