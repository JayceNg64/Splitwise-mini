import { Router } from "express";
import { createHash, randomUUID } from "node:crypto";
import { z } from "zod";
import type { Config } from "../../config/env.js";
import { transaction, type Database } from "../../database/client.js";
import { hash, token } from "../../shared/crypto.js";
import { ensure } from "../../shared/errors.js";
import { issueSession } from "./session.service.js";
export function googleRoutes(db: Database, config: Config) {
  const router = Router();
  const enabled = !!(
    config.GOOGLE_CLIENT_ID &&
    config.GOOGLE_CLIENT_SECRET &&
    config.GOOGLE_REDIRECT_URI &&
    config.GOOGLE_FRONTEND_URL
  );
  const states = db.db.collection<{
    _id: string;
    verifier: string;
    expiresAt: Date;
  }>("oauth_states");
  router.get("/status", (_req, res) => res.json({ enabled }));
  router.get("/start", async (_req, res) => {
    ensure(
      enabled,
      503,
      "GOOGLE_NOT_CONFIGURED",
      "Đăng nhập Google chưa được cấu hình.",
    );
    const state = token(),
      verifier = token();
    await states.insertOne({
      _id: hash(state),
      verifier,
      expiresAt: new Date(Date.now() + 5 * 60000),
    });
    res.cookie("splitwise_oauth", state, {
      httpOnly: true,
      sameSite: "lax",
      secure: config.NODE_ENV === "production",
      maxAge: 300000,
      path: "/api/auth/google",
    });
    const q = new URLSearchParams({
      client_id: config.GOOGLE_CLIENT_ID!,
      redirect_uri: config.GOOGLE_REDIRECT_URI!,
      response_type: "code",
      scope: "openid email profile",
      state,
      code_challenge: createHash("sha256").update(verifier).digest("base64url"),
      code_challenge_method: "S256",
    });
    res.redirect(`https://accounts.google.com/o/oauth2/v2/auth?${q}`);
  });
  router.get("/callback", async (req, res) => {
    ensure(
      enabled,
      503,
      "GOOGLE_NOT_CONFIGURED",
      "Đăng nhập Google chưa được cấu hình.",
    );
    const query = z
      .object({
        state: z.string().regex(/^[A-Za-z0-9_-]{43}$/),
        code: z.string().min(1).max(4096),
      })
      .parse(req.query);
    const cookie = (req.headers.cookie ?? "")
      .split(";")
      .map((x) => x.trim())
      .find((x) => x.startsWith("splitwise_oauth="))
      ?.slice("splitwise_oauth=".length);
    ensure(
      cookie === query.state,
      400,
      "OAUTH_STATE",
      "Phiên đăng nhập Google không hợp lệ.",
    );
    const saved = await states.findOneAndDelete({
      _id: hash(query.state),
      expiresAt: { $gt: new Date() },
    });
    ensure(
      saved,
      400,
      "OAUTH_STATE",
      "Phiên đăng nhập Google hết hạn hoặc đã dùng.",
    );
    res.clearCookie("splitwise_oauth", {
      path: "/api/auth/google",
      httpOnly: true,
      sameSite: "lax",
      secure: config.NODE_ENV === "production",
    });
    const exchange = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      signal: AbortSignal.timeout(10000),
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_id: config.GOOGLE_CLIENT_ID!,
        client_secret: config.GOOGLE_CLIENT_SECRET!,
        redirect_uri: config.GOOGLE_REDIRECT_URI!,
        code: query.code,
        code_verifier: saved.verifier,
        grant_type: "authorization_code",
      }),
    });
    ensure(
      exchange.ok,
      401,
      "GOOGLE_REJECTED",
      "Google từ chối xác thực. Hãy đăng nhập lại.",
    );
    const data = z
      .object({ access_token: z.string() })
      .parse(await exchange.json());
    const profileResponse = await fetch(
      "https://openidconnect.googleapis.com/v1/userinfo",
      {
        signal: AbortSignal.timeout(10000),
        headers: { Authorization: `Bearer ${data.access_token}` },
      },
    );
    ensure(
      profileResponse.ok,
      401,
      "GOOGLE_REJECTED",
      "Không xác minh được tài khoản Google.",
    );
    const profile = z
      .object({
        sub: z.string().min(1),
        email: z.string().email(),
        email_verified: z.literal(true),
        name: z.string().optional(),
      })
      .parse(await profileResponse.json());
    const result = await transaction(db, async (session) => {
      const email = profile.email.toLowerCase();
      const user = await db.users.findOneAndUpdate(
        { email },
        {
          $setOnInsert: {
            _id: randomUUID(),
            email,
            name: profile.name ?? email.split("@")[0],
            createdAt: new Date(),
          },
        },
        { upsert: true, returnDocument: "after", session },
      );
      ensure(user, 500, "ACCOUNT_ERROR", "Không tạo được tài khoản.");
      return issueSession(db, user, session);
    });
    res.redirect(
      `${config.GOOGLE_FRONTEND_URL!.replace(/\/$/, "")}/oauth#token=${result.accessToken}`,
    );
  });
  return router;
}
