import type { Request } from "express";
import { z } from "zod";
import { id } from "./schema.js";
export const param = (req: Request, key: string) => id.parse(req.params[key]);
export const idempotencyKey = (req: Request) =>
  z
    .string()
    .min(8)
    .max(128)
    .regex(/^[A-Za-z0-9._:-]+$/)
    .parse(req.get("Idempotency-Key"));
