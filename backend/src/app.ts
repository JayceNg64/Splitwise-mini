import express from "express";
import cors from "cors";
import helmet from "helmet";
import { rateLimit } from "express-rate-limit";
import type { Config } from "./config/env.js";
import type { Database } from "./database/client.js";
import type { Mailer } from "./integrations/email.js";
import { authenticate } from "./middleware/authenticate.js";
import { errorHandler } from "./middleware/error-handler.js";
import { authRoutes } from "./modules/auth/auth.routes.js";
import { groupRoutes } from "./modules/groups/groups.routes.js";
import {
  acceptSchema,
  invitationService,
} from "./modules/members/invitations.service.js";
import { AppError } from "./shared/errors.js";
import { idempotencyKey } from "./shared/http.js";
export function createApp(db: Database, config: Config, mailer: Mailer) {
  const app = express();
  app.disable("x-powered-by");
  app.use(helmet());
  const origins = new Set(
    config.FRONTEND_ORIGIN.split(",").map((s) => s.trim()),
  );
  app.use(
    cors({
      origin(origin, callback) {
        if (!origin || origins.has(origin)) callback(null, true);
        else
          callback(
            new AppError(403, "ORIGIN_NOT_ALLOWED", "Origin không được phép."),
          );
      },
      allowedHeaders: ["Content-Type", "Authorization", "Idempotency-Key"],
      methods: ["GET", "POST", "PATCH", "OPTIONS"],
    }),
  );
  app.use((_req, res, next) => {
    res.set("Cache-Control", "no-store");
    res.set("X-API-Version", "1");
    next();
  });
  app.use(
    rateLimit({
      windowMs: 60000,
      limit: config.NODE_ENV === "test" ? 10000 : 300,
      standardHeaders: "draft-8",
      legacyHeaders: false,
      message: {
        error: {
          code: "RATE_LIMITED",
          message: "Quá nhiều yêu cầu. Vui lòng thử lại sau.",
        },
      },
    }),
  );
  app.use(express.json({ limit: "3mb" }));
  app.get("/api/health", async (_req, res) => {
    try {
      await db.db.command({ ping: 1 });
      res.json({ status: "ok" });
    } catch {
      res.status(503).json({ status: "unavailable" });
    }
  });
  app.use("/api/auth", authRoutes(db, config, mailer));
  app.use("/api/groups", authenticate(db), groupRoutes(db));
  app.post("/api/invitations/accept", authenticate(db), async (req, res) => {
    res.json(
      await invitationService(db).accept(
        req.user,
        idempotencyKey(req),
        acceptSchema.parse(req.body).token,
      ),
    );
  });
  app.use((_req, _res, next) => {
    next(new AppError(404, "NOT_FOUND", "Không tìm thấy API."));
  });
  app.use(errorHandler);
  return app;
}
