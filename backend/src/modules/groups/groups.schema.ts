import { z } from "zod";
import { id, name, version } from "../../shared/schema.js";
export const newMemberSchema = z.object({ name }).strict();
export const createGroupSchema = z
  .object({
    name,
    kind: name.default("Khác"),
    description: z.string().trim().max(2000).default(""),
    currency: z.literal("VND").default("VND"),
    members: z.array(newMemberSchema).max(99).default([]),
  })
  .strict();
export const updateGroupSchema = z
  .object({
    name: name.optional(),
    kind: name.optional(),
    description: z.string().trim().max(2000).optional(),
    expectedVersion: version,
  })
  .strict()
  .refine(
    (v) =>
      v.name !== undefined ||
      v.kind !== undefined ||
      v.description !== undefined,
    "No changes",
  );
export const roleSchema = z
  .object({
    role: z.enum(["admin", "member", "viewer"]),
    expectedVersion: version,
  })
  .strict();
export const groupParams = z.object({ groupId: id });
