import { randomUUID } from "node:crypto";
import { Binary } from "mongodb";
import { z } from "zod";
import type { Database } from "../../database/client.js";
import type { User } from "../../database/types.js";
import { ensure } from "../../shared/errors.js";
import { mutateGroup } from "../groups/groups.repository.js";
export const attachmentSchema = z
  .object({
    name: z.string().trim().min(1).max(120),
    mimeType: z.enum(["image/png", "image/jpeg", "image/webp"]),
    base64: z
      .string()
      .min(4)
      .max(2800000)
      .regex(
        /^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/,
      ),
  })
  .strict();
export async function upload(
  db: Database,
  user: User,
  groupId: string,
  key: string,
  input: z.infer<typeof attachmentSchema>,
) {
  const data = Buffer.from(input.base64, "base64");
  ensure(
    data.length > 0 && data.length <= 2 * 1024 * 1024,
    413,
    "ATTACHMENT_TOO_LARGE",
    "Ảnh tối đa 2 MiB.",
  );
  const valid =
    input.mimeType === "image/png"
      ? data
          .subarray(0, 8)
          .equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))
      : input.mimeType === "image/jpeg"
        ? data[0] === 255 && data[1] === 216 && data[2] === 255
        : data.subarray(0, 4).toString() === "RIFF" &&
          data.subarray(8, 12).toString() === "WEBP";
  ensure(valid, 400, "INVALID_IMAGE", "Dữ liệu không khớp định dạng ảnh.");
  return mutateGroup(
    db,
    user,
    groupId,
    key,
    `groups:${groupId}:attachments:create`,
    input,
    async (_group, session) => {
      const attachment = {
        _id: randomUUID(),
        groupId,
        createdBy: user._id,
        name: input.name,
        mimeType: input.mimeType,
        data: new Binary(data),
        createdAt: new Date(),
      };
      await db.attachments.insertOne(attachment, { session });
      return {
        id: attachment._id,
        name: input.name,
        mimeType: input.mimeType,
        size: data.length,
      };
    },
  );
}
