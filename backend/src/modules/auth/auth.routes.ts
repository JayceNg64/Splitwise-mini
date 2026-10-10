import { Router } from "express";
import { rateLimit } from "express-rate-limit";
import type { Config } from "../../config/env.js";
import type { Database } from "../../database/client.js";
import type { Mailer } from "../../integrations/email.js";
import { authenticate } from "../../middleware/authenticate.js";
import { publicDoc } from "../../shared/serialize.js";
import { requestOtpSchema, verifyOtpSchema } from "./auth.schema.js";
import { authService } from "./auth.service.js";
import { googleRoutes } from "./google.routes.js";
export function authRoutes(db: Database, config: Config, mailer: Mailer) {
  const router = Router();
  const service = authService(db, config, mailer);
  router.use(
    rateLimit({
      windowMs: 15 * 60000,
      limit: config.NODE_ENV === "test" ? 1000 : 60,
      standardHeaders: "draft-8",
      legacyHeaders: false,
      message: {
        error: {
          code: "RATE_LIMITED",
          message: "Quá nhiều yêu cầu đăng nhập. Hãy thử lại sau.",
        },
      },
    }),
  );
  router.use("/google", googleRoutes(db, config));
  router.post("/otp/request", async (req, res) => {
    const body = requestOtpSchema.parse(req.body);
    res.status(202).json(await service.requestOtp(body.email));
  });
  router.post("/otp/verify", async (req, res) => {
    const body = verifyOtpSchema.parse(req.body);
    res.json(await service.verifyOtp(body.email, body.code, body.name));
  });
  router.get("/me", authenticate(db), (req, res) => {
    res.json(publicDoc(req.user));
  });
  router.post("/logout", authenticate(db), async (req, res) => {
    await db.sessions.deleteOne({ _id: req.sessionHash });
    res.status(204).end();
  });
  return router;
}
