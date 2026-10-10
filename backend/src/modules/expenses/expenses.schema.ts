import { z } from "zod";
import {
  date,
  id,
  money,
  name,
  positiveMoney,
  version,
} from "../../shared/schema.js";
const allocation = z.object({ memberId: id, amountMinor: money }).strict();
const common = {
  title: name,
  amountMinor: positiveMoney,
  date,
  category: name.default("Khác"),
  payers: z.array(allocation).min(1).max(100),
  expectedVersion: version,
  reason: z.string().trim().max(1000).optional(),
};
export const expenseSchema = z.discriminatedUnion("split", [
  z
    .object({
      ...common,
      split: z.literal("equal"),
      participantIds: z.array(id).min(1).max(100),
    })
    .strict(),
  z
    .object({
      ...common,
      split: z.literal("amount"),
      shares: z.array(allocation).min(1).max(100),
    })
    .strict(),
  z
    .object({
      ...common,
      split: z.literal("weighted"),
      weights: z
        .array(
          z
            .object({
              memberId: id,
              weight: z.number().int().min(0).max(Number.MAX_SAFE_INTEGER),
            })
            .strict(),
        )
        .min(1)
        .max(100),
    })
    .strict(),
]);
