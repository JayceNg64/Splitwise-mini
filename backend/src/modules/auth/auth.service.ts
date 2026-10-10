import { randomInt, randomUUID, timingSafeEqual } from "node:crypto";
import type { Config } from "../../config/env.js";
import { transaction, type Database } from "../../database/client.js";
import type { Mailer } from "../../integrations/email.js";
import { AppError, ensure } from "../../shared/errors.js";
import { hash, otpHash, token } from "../../shared/crypto.js";
import { publicDoc } from "../../shared/serialize.js";

export function authService(db: Database, config: Config, mailer: Mailer) {
  return {
    async requestOtp(email: string) {
      const now = new Date();
      const code = String(randomInt(0, 1000000)).padStart(6, "0");
      const challenge = randomUUID();
      try {
        await db.otps.updateOne(
          {
            _id: email,
            $or: [
              { resendAt: { $lte: now } },
              { resendAt: { $exists: false } },
            ],
          },
          {
            $set: {
              challenge,
              codeHash: otpHash(config.AUTH_SECRET, email, challenge, code),
              attempts: 0,
              expiresAt: new Date(now.getTime() + 5 * 60000),
              resendAt: new Date(now.getTime() + 60000),
            },
          },
          { upsert: true },
        );
      } catch (error) {
        if ((error as { code?: number }).code === 11000)
          throw new AppError(
            429,
            "OTP_COOLDOWN",
            "Vui lòng đợi 60 giây trước khi gửi lại OTP.",
          );
        throw error;
      }
      try {
        await mailer.send({
          to: email,
          subject: "Mã đăng nhập Splitwise Mini",
          text: `Mã OTP của bạn: ${code}. Có hiệu lực trong 5 phút, chỉ dùng một lần.`,
        });
      } catch {
        await db.otps.deleteOne({ _id: email, challenge });
        throw new AppError(
          503,
          "EMAIL_UNAVAILABLE",
          "Chưa gửi được email. Vui lòng thử lại.",
        );
      }
      return {
        message: "Đã tạo yêu cầu OTP.",
        expiresInSeconds: 300,
        retryAfterSeconds: 60,
      };
    },
    async verifyOtp(email: string, code: string, name?: string) {
      const accessToken = token();
      const result = await transaction(db, async (session) => {
        const now = new Date();
        const otp = await db.otps.findOne({ _id: email }, { session });
        if (!otp || otp.expiresAt <= now || otp.attempts >= 5) return null;
        const expected = otpHash(
          config.AUTH_SECRET,
          email,
          otp.challenge,
          code,
        );
        if (
          !timingSafeEqual(Buffer.from(expected), Buffer.from(otp.codeHash))
        ) {
          await db.otps.updateOne(
            { _id: email },
            { $inc: { attempts: 1 } },
            { session },
          );
          return null;
        }
        await db.otps.deleteOne({ _id: email }, { session });
        const user = await db.users.findOneAndUpdate(
          { email },
          {
            $setOnInsert: {
              _id: randomUUID(),
              email,
              name: name ?? email.split("@")[0],
              createdAt: now,
            },
          },
          { upsert: true, returnDocument: "after", session },
        );
        ensure(user, 500, "INTERNAL_ERROR", "Không tạo được tài khoản.");
        const expiresAt = new Date(now.getTime() + 7 * 24 * 60 * 60000);
        await db.sessions.insertOne(
          {
            _id: hash(accessToken),
            userId: user._id,
            createdAt: now,
            expiresAt,
          },
          { session },
        );
        return {
          accessToken,
          tokenType: "Bearer",
          expiresAt,
          user: publicDoc(user),
        };
      });
      ensure(
        result,
        400,
        "INVALID_OTP",
        "OTP không đúng, hết hạn hoặc đã hết lượt thử.",
      );
      return result;
    },
  };
}
