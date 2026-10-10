import { readConfig } from "../config/env.js";
import { smtpTransport } from "./email.js";
try {
  const config = readConfig();
  if (config.MAIL_MODE !== "smtp") {
    console.log(
      "MAIL_MODE=file: email is saved locally. Set MAIL_MODE=smtp and configure SMTP_HOST/PORT/USER/PASS first.",
    );
    process.exitCode = 1;
  } else {
    const transport = smtpTransport(config);
    try {
      await transport.verify();
      console.log("SMTP connection and authentication OK. No email sent.");
    } finally {
      transport.close();
    }
  }
} catch (error) {
  const code = (error as { code?: string }).code;
  console.error(
    code === "EAUTH"
      ? "SMTP authentication failed. Check SMTP_USER and the provider app password."
      : "SMTP check failed. Check host, port, TLS, network access and environment configuration.",
  );
  process.exitCode = 1;
}
