import { z } from "zod";
import { email, name } from "../../shared/schema.js";
export const requestOtpSchema = z.object({ email }).strict();
export const verifyOtpSchema = z
  .object({
    email,
    code: z.string().regex(/^\d{6}$/),
    name: name.optional(),
  })
  .strict();
