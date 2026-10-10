import { randomUUID } from "node:crypto";
import { readConfig } from "../config/env.js";
import { ensure } from "../shared/errors.js";
import { email } from "../shared/schema.js";
import { groupService } from "../modules/groups/groups.service.js";
import { expenseService } from "../modules/expenses/expenses.service.js";
import { connect } from "./client.js";
import { ensureIndexes } from "./indexes.js";
const config = readConfig();
ensure(
  config.NODE_ENV === "development",
  400,
  "SEED_DISABLED",
  "Seed is development-only.",
);
const seedEmail = email.parse(process.env.SEED_EMAIL ?? "demo@example.com");
const db = await connect(config);
try {
  await ensureIndexes(db);
  const user = await db.users.findOneAndUpdate(
    { email: seedEmail },
    {
      $setOnInsert: {
        _id: randomUUID(),
        email: seedEmail,
        name: "Demo",
        createdAt: new Date(),
      },
    },
    { upsert: true, returnDocument: "after" },
  );
  ensure(user, 500, "SEED_ERROR", "Cannot create seed user");
  const group = await groupService(db).create(user, "seed:group:v1", {
    name: "Nhóm thử backend",
    kind: "Chuyến đi",
    currency: "VND",
    description: "Nhóm mẫu",
    members: [{ name: "Mai" }, { name: "Nam" }],
  });
  await expenseService(db).save(user, group.id, "seed:expense:v1", {
    title: "Ăn tối",
    amountMinor: 300000,
    date: "2026-10-08",
    category: "Ăn uống",
    payers: [{ memberId: group.members[0].id, amountMinor: 300000 }],
    split: "equal",
    participantIds: group.members.map((m) => m.id),
    expectedVersion: 1,
  });
  console.log(
    "Seed ready. Sign in with SEED_EMAIL through the normal OTP flow.",
  );
} finally {
  await db.client.close();
}
