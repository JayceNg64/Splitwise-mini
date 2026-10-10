import type { ErrorRequestHandler } from "express";
import { ZodError } from "zod";
import { AppError } from "../shared/errors.js";
export const errorHandler: ErrorRequestHandler = (error, _req, res, _next) => {
  if (error instanceof AppError) {
    res
      .status(error.status)
      .json({ error: { code: error.code, message: error.message } });
    return;
  }
  if (error instanceof ZodError) {
    res.status(400).json({
      error: {
        code: "VALIDATION_ERROR",
        message: "Dữ liệu không hợp lệ.",
        fields: error.issues.map((i) => ({
          path: i.path.join("."),
          message: i.message,
        })),
      },
    });
    return;
  }
  if (error?.type === "entity.too.large") {
    res.status(413).json({
      error: {
        code: "PAYLOAD_TOO_LARGE",
        message: "Nội dung vượt giới hạn.",
      },
    });
    return;
  }
  if (error?.type === "entity.parse.failed") {
    res
      .status(400)
      .json({ error: { code: "INVALID_JSON", message: "JSON không hợp lệ." } });
    return;
  }
  if (error?.code === 11000) {
    res.status(409).json({
      error: {
        code: "CONFLICT",
        message: "Dữ liệu trùng hoặc yêu cầu đã được xử lý. Vui lòng tải lại.",
      },
    });
    return;
  }
  if (error instanceof RangeError) {
    res
      .status(400)
      .json({ error: { code: "INVALID_LEDGER", message: error.message } });
    return;
  }
  // Do not log request bodies, credentials, tokens or MongoDB connection strings.
  console.error(
    "API failure:",
    error instanceof Error ? error.name : "UnknownError",
  );
  res
    .status(500)
    .json({ error: { code: "INTERNAL_ERROR", message: "Lỗi máy chủ." } });
};
