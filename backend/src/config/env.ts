import "dotenv/config";
import { z } from "zod";

const schema = z
  .object({
    NODE_ENV: z
      .enum(["development", "test", "production"])
      .default("development"),
    HOST: z.string().default("127.0.0.1"),
    PORT: z.coerce.number().int().min(1).max(65535).default(3001),
    FRONTEND_ORIGIN: z
      .string()
      .default("http://localhost:5173,http://127.0.0.1:5173"),
    MONGODB_URI: z.string().regex(/^mongodb(?:\+srv)?:\/\//),
    MONGODB_DB: z
      .string()
      .regex(/^[a-zA-Z0-9_-]+$/)
      .default("splitwise_mini"),
    AUTH_SECRET: z
      .string()
      .min(32)
      .refine(
        (v) => !v.startsWith("replace-with"),
        "Generate a random AUTH_SECRET",
      ),
    MAIL_MODE: z.enum(["file", "smtp"]).default("file"),
    MAIL_FROM: z.string().default("Splitwise Mini <no-reply@example.com>"),
    SMTP_HOST: z.string().default(""),
    SMTP_PORT: z.coerce.number().int().positive().default(587),
    SMTP_SECURE: z
      .enum(["true", "false"])
      .default("false")
      .transform((v) => v === "true"),
    SMTP_USER: z.string().default(""),
    SMTP_PASS: z.string().default(""),
    GOOGLE_CLIENT_ID: z.string().optional(),
    GOOGLE_CLIENT_SECRET: z.string().optional(),
    GOOGLE_REDIRECT_URI: z.string().url().optional(),
    GOOGLE_FRONTEND_URL: z.string().url().optional(),
  })
  .superRefine((env, ctx) => {
    if (env.NODE_ENV === "production" && env.MAIL_MODE !== "smtp")
      ctx.addIssue({
        code: "custom",
        path: ["MAIL_MODE"],
        message: "Production requires SMTP",
      });
    if (env.MAIL_MODE === "smtp" && !env.SMTP_HOST)
      ctx.addIssue({
        code: "custom",
        path: ["SMTP_HOST"],
        message: "SMTP host required",
      });
  });
export type Config = z.infer<typeof schema>;
export function readConfig(): Config {
  const result = schema.safeParse(process.env);
  if (!result.success)
    throw new Error(
      `Invalid environment: ${result.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ")}`,
    );
  return result.data;
}
