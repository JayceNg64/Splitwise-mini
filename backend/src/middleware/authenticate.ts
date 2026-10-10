import type { RequestHandler } from "express";
import type { Database } from "../database/client.js";
import type { User } from "../database/types.js";
import { hash } from "../shared/crypto.js";
import { ensure } from "../shared/errors.js";
declare global {
  namespace Express {
    interface Request {
      user: User;
      sessionHash: string;
    }
  }
}
export function authenticate(db: Database): RequestHandler {
  return async (req, _res, next) => {
    const match = /^Bearer ([A-Za-z0-9_-]{43})$/.exec(
      req.get("authorization") ?? "",
    );
    ensure(match, 401, "UNAUTHENTICATED", "Vui lòng đăng nhập.");
    const sessionHash = hash(match[1]);
    const session = await db.sessions.findOne({
      _id: sessionHash,
      expiresAt: { $gt: new Date() },
    });
    const user = session && (await db.users.findOne({ _id: session.userId }));
    ensure(user, 401, "UNAUTHENTICATED", "Phiên đăng nhập không còn hiệu lực.");
    ensure(
      !user.guest,
      401,
      "UNAUTHENTICATED",
      "Truy cập khách đã ngừng hỗ trợ. Vui lòng đăng nhập bằng email hoặc Google.",
    );
    req.user = user;
    req.sessionHash = sessionHash;
    next();
  };
}
