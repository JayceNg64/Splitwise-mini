import { mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { randomUUID } from "node:crypto";
import nodemailer from "nodemailer";
import type { Config } from "../config/env.js";
export type Mail = { to: string; subject: string; text: string };
export type Mailer = { send(mail: Mail): Promise<void> };
export function smtpTransport(config: Config) {
  return nodemailer.createTransport({
    host: config.SMTP_HOST,
    port: config.SMTP_PORT,
    secure: config.SMTP_SECURE,
    requireTLS: !config.SMTP_SECURE,
    connectionTimeout: 15000,
    greetingTimeout: 15000,
    socketTimeout: 20000,
    auth: config.SMTP_USER
      ? { user: config.SMTP_USER, pass: config.SMTP_PASS }
      : undefined,
  });
}
export function createMailer(config: Config): Mailer {
  if (config.MAIL_MODE === "file") {
    if (config.NODE_ENV === "production")
      throw new Error("File mail is development-only");
    return {
      async send(mail) {
        const dir = resolve(".local/mail");
        await mkdir(dir, { recursive: true });
        await writeFile(
          resolve(dir, `${Date.now()}-${randomUUID()}.json`),
          JSON.stringify({ ...mail, createdAt: new Date() }, null, 2),
          { mode: 0o600 },
        );
      },
    };
  }
  const transport = smtpTransport(config);
  return {
    async send(mail) {
      await transport.sendMail({ from: config.MAIL_FROM, ...mail });
    },
  };
}
