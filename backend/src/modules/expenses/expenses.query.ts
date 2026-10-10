import { z } from "zod";
import type { Filter } from "mongodb";
import type { Expense } from "../../database/types.js";
import { date, id, pagination } from "../../shared/schema.js";

export const expenseQuery = pagination
  .extend({
    q: z.string().trim().max(120).optional(),
    category: z.string().trim().min(1).max(120).optional(),
    from: date.optional(),
    to: date.optional(),
    memberId: id.optional(),
    canceled: z.enum(["true", "false"]).optional(),
  })
  .strict()
  .refine((v) => !v.from || !v.to || v.from <= v.to, {
    message: "from must not exceed to",
    path: ["from"],
  });

export function expenseFilter(
  groupId: string,
  query: z.infer<typeof expenseQuery>,
): Filter<Expense> {
  return {
    groupId,
    ...(query.memberId
      ? {
          $or: [
            { "payers.memberId": query.memberId },
            { "shares.memberId": query.memberId },
          ],
        }
      : {}),
    ...(query.canceled === undefined
      ? {}
      : { canceled: query.canceled === "true" }),
    ...(query.category ? { category: query.category } : {}),
    ...(query.q
      ? {
          title: {
            $regex: query.q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"),
            $options: "i",
          },
        }
      : {}),
    ...(query.from || query.to
      ? {
          date: {
            ...(query.from ? { $gte: query.from } : {}),
            ...(query.to ? { $lte: query.to } : {}),
          },
        }
      : {}),
  };
}
