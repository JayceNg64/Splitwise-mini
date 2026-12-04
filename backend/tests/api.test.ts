import { issueSession } from "../src/modules/auth/session.service.js";
import { backupDatabase, restoreDatabase } from "../src/database/backup.js";
import assert from "node:assert/strict";
import { after, before, beforeEach, test } from "node:test";
import { randomUUID } from "node:crypto";
import { resolve } from "node:path";
import request from "supertest";
import { MongoMemoryReplSet } from "mongodb-memory-server";
import { createApp } from "../src/app.js";
import type { Config } from "../src/config/env.js";
import { connect, transaction, type Database } from "../src/database/client.js";
import { ensureIndexes } from "../src/database/indexes.js";
import type { Mail } from "../src/integrations/email.js";

let repl: MongoMemoryReplSet, db: Database, app: ReturnType<typeof createApp>;
const mails: Mail[] = [];
let config: Config;
test("expense filters are literal, scoped and paginate filtered totals", async () => {
  const f = await fixture();
  await post(`${f.base}/expenses`, f.alice.token, {
    ...f.expense,
    title: "Dinner [A]+",
    category: "Food",
  }).expect(201);
  await post(`${f.base}/expenses`, f.alice.token, {
    ...f.expense,
    title: "DINNER tomorrow",
    category: "Food",
    date: "2026-10-09",
    expectedVersion: 3,
  }).expect(201);
  const literal = await get(
    `${f.base}/expenses?q=${encodeURIComponent("[A]+")}`,
    f.bob.token,
  ).expect(200);
  assert.equal(literal.body.total, 1);
  assert.equal(literal.body.items[0].title, "Dinner [A]+");
  const first = await get(
    `${f.base}/expenses?q=dinner&category=Food&from=2026-10-08&to=2026-10-09&limit=1`,
    f.alice.token,
  ).expect(200);
  assert.equal(first.body.total, 2);
  assert.equal(first.body.hasMore, true);
  const last = await get(
    `${f.base}/expenses?q=dinner&limit=1&offset=1`,
    f.alice.token,
  ).expect(200);
  assert.equal(last.body.hasMore, false);
  assert.notEqual(first.body.items[0].id, last.body.items[0].id);
  const empty = await get(`${f.base}/expenses?offset=10`, f.alice.token).expect(
    200,
  );
  assert.equal(empty.body.total, 2);
  assert.deepEqual(empty.body.items, []);
  await get(
    `${f.base}/expenses?from=2026-10-10&to=2026-10-08`,
    f.alice.token,
  ).expect(400);
  await get(`${f.base}/expenses?from=2026-02-30`, f.alice.token).expect(400);
  const outsider = await login("outsider@example.com");
  await get(`${f.base}/expenses?q=dinner`, outsider.token).expect(404);
  const other = await post("/api/groups", f.alice.token, {
    name: "Empty",
  }).expect(201);
  assert.equal(
    (await get(`/api/groups/${other.body.id}/expenses`, f.alice.token)).body
      .total,
    0,
  );
  assert.equal((await get("/api/groups?limit=1", f.alice.token)).body.total, 2);
});

test("invitation lists hide tokens, distinguish expiry, and revoke idempotently", async () => {
  const f = await fixture();
  const invite = await post(`${f.base}/invitations`, f.alice.token, {
    email: "new@example.com",
  }).expect(201);
  await get(`${f.base}/invitations`, f.bob.token).expect(403);
  await post(
    `${f.base}/invitations/${invite.body.id}/revoke`,
    f.bob.token,
    {},
  ).expect(403);
  const active = await get(
    `${f.base}/invitations?status=pending`,
    f.alice.token,
  ).expect(200);
  assert.equal(active.body.total, 1);
  assert.equal(active.body.items[0].token, undefined);
  assert.equal(active.body.items[0].tokenHash, undefined);
  await db.invitations.updateOne(
    { _id: invite.body.id },
    { $set: { expiresAt: new Date(0) } },
  );
  assert.equal(
    (await get(`${f.base}/invitations?status=pending`, f.alice.token)).body
      .total,
    0,
  );
  const expired = await get(
    `${f.base}/invitations?status=expired`,
    f.alice.token,
  ).expect(200);
  assert.equal(expired.body.items[0].status, "expired");
  const key = randomUUID(),
    url = `${f.base}/invitations/${invite.body.id}/revoke`;
  await post(url, f.alice.token, {}, key).expect(200);
  await post(url, f.alice.token, {}, key).expect(200);
  assert.equal(
    await db.activity.countDocuments({
      entityId: invite.body.id,
      action: "invitation.revoked",
    }),
    1,
  );
  assert.equal(
    (await get(`${f.base}/invitations?status=revoked`, f.alice.token)).body
      .total,
    1,
  );
  const accepted = (
    await get(`${f.base}/invitations?status=accepted`, f.alice.token)
  ).body.items[0];
  await post(
    `${f.base}/invitations/${accepted.id}/revoke`,
    f.alice.token,
    {},
  ).expect(409);
  const other = await post("/api/groups", f.alice.token, {
    name: "Other",
  }).expect(201);
  await post(
    `/api/groups/${other.body.id}/invitations/${invite.body.id}/revoke`,
    f.alice.token,
    {},
  ).expect(404);
});

test("accepting and revoking the same invitation cannot both succeed", async () => {
  const alice = await login("owner@example.com"),
    bob = await login("joiner@example.com");
  const { body: group } = await post("/api/groups", alice.token, {
    name: "Race",
  }).expect(201);
  const base = `/api/groups/${group.id}`;
  const { body: invite } = await post(`${base}/invitations`, alice.token, {
    email: "joiner@example.com",
  }).expect(201);
  const [accept, revoke] = await Promise.all([
    post("/api/invitations/accept", bob.token, { token: invite.token }),
    post(`${base}/invitations/${invite.id}/revoke`, alice.token, {}),
  ]);
  assert.equal([accept, revoke].filter((r) => r.status === 200).length, 1);
  const stored = await db.invitations.findOne({ _id: invite.id });
  const joined = (await db.groups.findOne({ _id: group.id }))!.members.some(
    (m) => m.userId === bob.user.id,
  );
  assert.equal(joined, stored!.status === "accepted");
  if (stored!.status === "revoked")
    await post("/api/invitations/accept", bob.token, {
      token: invite.token,
    }).expect(404);
});
before(
  async () => {
    repl = await MongoMemoryReplSet.create({
      binary: { downloadDir: resolve(".local/mongodb-binaries") },
      replSet: { count: 1, storageEngine: "wiredTiger" },
    });
    config = {
      NODE_ENV: "test",
      HOST: "127.0.0.1",
      PORT: 3001,
      FRONTEND_ORIGIN: "http://localhost:5173",
      MONGODB_URI: repl.getUri(),
      MONGODB_DB: `splitwise_test_${randomUUID().replaceAll("-", "")}`,
      AUTH_SECRET: "test-only-secret-longer-than-thirty-two-characters",
      MAIL_MODE: "file",
      MAIL_FROM: "test@example.com",
      SMTP_HOST: "",
      SMTP_PORT: 587,
      SMTP_SECURE: false,
      SMTP_USER: "",
      SMTP_PASS: "",
    };
    db = await connect(config);
    await ensureIndexes(db);
    app = createApp(db, config, {
      async send(mail) {
        mails.push(mail);
      },
    });
  },
  { timeout: 300000 },
);
after(async () => {
  await db?.client.close();
  await repl?.stop();
});
beforeEach(async () => {
  assert.ok(db.db.databaseName.startsWith("splitwise_test_"));
  for (const collection of await db.db.collections())
    await collection.deleteMany({});
  mails.length = 0;
});

async function login(email: string, name = email.split("@")[0]) {
  await request(app).post("/api/auth/otp/request").send({ email }).expect(202);
  const code = mails
    .findLast((m) => m.to === email)!
    .text.match(/\b\d{6}\b/)![0];
  const response = await request(app)
    .post("/api/auth/otp/verify")
    .send({ email, code, name })
    .expect(200);
  return {
    token: response.body.accessToken as string,
    user: response.body.user,
  };
}
function post(url: string, token: string, body: object, key = randomUUID()) {
  return request(app)
    .post(url)
    .auth(token, { type: "bearer" })
    .set("Idempotency-Key", key)
    .send(body);
}
function get(url: string, token: string) {
  return request(app).get(url).auth(token, { type: "bearer" });
}
async function fixture() {
  const alice = await login("alice@example.com");
  const bob = await login("bob@example.com");
  const { body: group } = await post("/api/groups", alice.token, {
    name: "Test group",
    members: [{ name: "Bob" }],
  }).expect(201);
  const base = `/api/groups/${group.id}`;
  const { body: invite } = await post(`${base}/invitations`, alice.token, {
    email: "bob@example.com",
    memberId: group.members[1].id,
  }).expect(201);
  await post("/api/invitations/accept", bob.token, {
    token: invite.token,
  }).expect(200);
  const a = group.members[0].id as string,
    b = group.members[1].id as string;
  const expense = {
    title: "Dinner",
    amountMinor: 100,
    date: "2026-10-08",
    payers: [{ memberId: a, amountMinor: 100 }],
    split: "equal",
    participantIds: [a, b],
    expectedVersion: 2,
  };
  return { alice, bob, group, base, a, b, expense };
}

test("health, authentication, malformed input and CORS boundaries", async () => {
  await request(app).get("/api/health").expect(200);
  await request(app).get("/api/groups").expect(401);
  await request(app)
    .get("/api/health")
    .set("Origin", "https://untrusted.example")
    .expect(403);
  await request(app)
    .post("/api/auth/otp/request")
    .send({ email: { $ne: null } })
    .expect(400);
  await request(app)
    .post("/api/auth/otp/request")
    .set("Content-Type", "application/json")
    .send("{")
    .expect(400);
  await request(app).get("/api/missing").expect(404);
});

test("OTP cooldown, attempt limit, single use and logout revocation", async () => {
  const email = "auth@example.com";
  await request(app).post("/api/auth/otp/request").send({ email }).expect(202);
  await request(app).post("/api/auth/otp/request").send({ email }).expect(429);
  const code = mails[0].text.match(/\b\d{6}\b/)![0];
  const wrong = code === "000000" ? "111111" : "000000";
  for (let i = 0; i < 5; i++)
    await request(app)
      .post("/api/auth/otp/verify")
      .send({ email, code: wrong })
      .expect(400);
  await request(app)
    .post("/api/auth/otp/verify")
    .send({ email, code })
    .expect(400);
  assert.equal(await db.sessions.countDocuments(), 0);
  const user = await login("valid@example.com");
  const validCode = mails
    .findLast((m) => m.to === "valid@example.com")!
    .text.match(/\b\d{6}\b/)![0];
  await request(app)
    .post("/api/auth/otp/verify")
    .send({ email: "valid@example.com", code: validCode })
    .expect(400);
  await get("/api/auth/me", user.token).expect(200);
  await post("/api/auth/logout", user.token, {}).expect(204);
  await get("/api/auth/me", user.token).expect(401);
  const stored = await db.otps.findOne({ _id: email });
  assert.equal(stored?.attempts, 5);
  assert.ok(stored && !JSON.stringify(stored).includes(`"${code}"`));
});

test("expired OTP and expired sessions are rejected even before TTL cleanup", async () => {
  const user = await login("expired@example.com");
  await db.sessions.updateMany({}, { $set: { expiresAt: new Date(0) } });
  await get("/api/auth/me", user.token).expect(401);
  await request(app)
    .post("/api/auth/otp/request")
    .send({ email: "old@example.com" })
    .expect(202);
  const code = mails
    .findLast((m) => m.to === "old@example.com")!
    .text.match(/\b\d{6}\b/)![0];
  await db.otps.updateOne(
    { _id: "old@example.com" },
    { $set: { expiresAt: new Date(0) } },
  );
  await request(app)
    .post("/api/auth/otp/verify")
    .send({ email: "old@example.com", code })
    .expect(400);
});

test("group creation retries are idempotent, including simultaneous requests", async () => {
  const alice = await login("alice@example.com");
  const key = randomUUID(),
    body = { name: "One group" };
  const responses = await Promise.all([
    post("/api/groups", alice.token, body, key),
    post("/api/groups", alice.token, body, key),
  ]);
  assert.deepEqual(
    responses.map((r) => r.status),
    [201, 201],
  );
  assert.equal(responses[0].body.id, responses[1].body.id);
  assert.equal(await db.groups.countDocuments(), 1);
  await post("/api/groups", alice.token, { name: "Other group" }, key).expect(
    409,
  );
  await request(app)
    .post("/api/groups")
    .auth(alice.token, { type: "bearer" })
    .send(body)
    .expect(400);
});

test("invitations bind only the invited email and keep placeholder member IDs", async () => {
  const alice = await login("alice@example.com"),
    bob = await login("bob@example.com"),
    eve = await login("eve@example.com");
  const { body: group } = await post("/api/groups", alice.token, {
    name: "Private",
    members: [{ name: "Bob" }],
  }).expect(201);
  const base = `/api/groups/${group.id}`;
  const { body: invite } = await post(`${base}/invitations`, alice.token, {
    email: "bob@example.com",
    memberId: group.members[1].id,
  }).expect(201);
  await post("/api/invitations/accept", eve.token, {
    token: invite.token,
  }).expect(404);
  const { body: accepted } = await post("/api/invitations/accept", bob.token, {
    token: invite.token,
  }).expect(200);
  assert.equal(accepted.memberId, group.members[1].id);
  await post("/api/invitations/accept", bob.token, {
    token: invite.token,
  }).expect(404);
  await get(base, eve.token).expect(404);
  await get(`${base}/expenses`, eve.token).expect(404);
  await post(`${base}/members`, bob.token, { name: "Unauthorized" }).expect(
    403,
  );
  await request(app)
    .patch(`${base}/members/${group.members[0].id}/role`)
    .auth(bob.token, { type: "bearer" })
    .set("Idempotency-Key", randomUUID())
    .send({ role: "member", expectedVersion: 2 })
    .expect(403);
});

test("equal allocation, both plans, pending isolation and partial confirmation", async () => {
  const f = await fixture();
  await post(`${f.base}/expenses`, f.alice.token, f.expense).expect(201);
  const { body: balances } = await get(
    `${f.base}/balances`,
    f.alice.token,
  ).expect(200);
  assert.equal(
    balances.balances.find((b: any) => b.memberId === f.a).balanceMinor,
    50,
  );
  const { body: plan } = await get(
    `${f.base}/settlements/plan`,
    f.bob.token,
  ).expect(200);
  assert.equal(plan.transactionCount, 1);
  assert.equal(plan.optimalityScope, "group");
  const { body: collector } = await get(
    `${f.base}/settlements/plan?mode=collector&collectorId=${f.a}`,
    f.alice.token,
  ).expect(200);
  assert.equal(collector.optimalityScope, "selected-collector");
  await get(`${f.base}/settlements/plan?mode=collector`, f.alice.token).expect(
    400,
  );
  const body = {
    from: f.b,
    to: f.a,
    amountMinor: 20,
    date: "2026-10-08",
    ledgerVersion: 3,
  };
  const key = randomUUID();
  const { body: pending } = await post(
    `${f.base}/settlements`,
    f.bob.token,
    body,
    key,
  ).expect(201);
  const retry = await post(
    `${f.base}/settlements`,
    f.bob.token,
    body,
    key,
  ).expect(201);
  assert.equal(retry.body.settlement.id, pending.settlement.id);
  assert.equal(
    (await get(`${f.base}/balances`, f.alice.token)).body.balances.find(
      (b: any) => b.memberId === f.a,
    ).balanceMinor,
    50,
  );
  await post(`${f.base}/settlements`, f.bob.token, body).expect(409);
  const confirmation = `${f.base}/settlements/${pending.settlement.id}/confirm`;
  await post(confirmation, f.bob.token, { reviewedVersion: 3 }).expect(403);
  await post(confirmation, f.alice.token, { reviewedVersion: 3 }).expect(200);
  const next = await get(`${f.base}/balances`, f.alice.token).expect(200);
  assert.equal(next.body.ledgerVersion, 4);
  assert.equal(
    next.body.balances.find((b: any) => b.memberId === f.a).balanceMinor,
    30,
  );
  await post(confirmation, f.alice.token, { reviewedVersion: 4 }).expect(409);
});

test("invalid allocations roll back all writes and stale concurrent expenses do not overwrite", async () => {
  const f = await fixture();
  const before = await db.activity.countDocuments();
  await post(`${f.base}/expenses`, f.alice.token, {
    ...f.expense,
    payers: [{ memberId: f.a, amountMinor: 99 }],
  }).expect(400);
  await post(`${f.base}/expenses`, f.alice.token, {
    ...f.expense,
    participantIds: [f.a, randomUUID()],
  }).expect(400);
  await post(`${f.base}/expenses`, f.alice.token, {
    ...f.expense,
    participantIds: [f.a, f.a],
  }).expect(400);
  await post(`${f.base}/expenses`, f.alice.token, {
    ...f.expense,
    amountMinor: 1.5,
  }).expect(400);
  await post(`${f.base}/expenses`, f.alice.token, {
    ...f.expense,
    date: "2026-02-30",
  }).expect(400);
  assert.equal(await db.expenses.countDocuments(), 0);
  assert.equal(await db.activity.countDocuments(), before);
  assert.equal(
    (await db.groups.findOne({ _id: f.group.id }))!.ledgerVersion,
    2,
  );
  const responses = await Promise.all([
    post(`${f.base}/expenses`, f.alice.token, f.expense),
    post(`${f.base}/expenses`, f.alice.token, {
      ...f.expense,
      title: "Second",
    }),
  ]);
  assert.deepEqual(responses.map((r) => r.status).sort(), [201, 409]);
  assert.equal(await db.expenses.countDocuments(), 1);
});

test("weighted and explicit shares preserve money, edits have audit history and cancel is soft", async () => {
  const f = await fixture();
  const { participantIds: _, ...base } = f.expense;
  const { body: created } = await post(`${f.base}/expenses`, f.alice.token, {
    ...base,
    split: "weighted",
    weights: [
      { memberId: f.a, weight: 1 },
      { memberId: f.b, weight: 3 },
    ],
  }).expect(201);
  assert.equal(
    created.expense.shares.find((s: any) => s.memberId === f.b).amountMinor,
    75,
  );
  const editUrl = `${f.base}/expenses/${created.expense.id}`;
  const edited = {
    ...base,
    reason: "Sửa phân bổ",
    split: "amount",
    shares: [
      { memberId: f.a, amountMinor: 10 },
      { memberId: f.b, amountMinor: 90 },
    ],
    expectedVersion: 3,
  };
  await request(app)
    .patch(editUrl)
    .auth(f.bob.token, { type: "bearer" })
    .set("Idempotency-Key", randomUUID())
    .send(edited)
    .expect(403);
  await request(app)
    .patch(editUrl)
    .auth(f.alice.token, { type: "bearer" })
    .set("Idempotency-Key", randomUUID())
    .send(edited)
    .expect(200);
  const detail = await get(editUrl, f.alice.token).expect(200);
  assert.equal(detail.body.history.length, 2);
  await post(`${editUrl}/cancel`, f.alice.token, {
    expectedVersion: 4,
    reason: "Hủy khoản ghi sai",
  }).expect(200);
  const balances = await get(`${f.base}/balances`, f.alice.token).expect(200);
  assert.ok(balances.body.balances.every((b: any) => b.balanceMinor === 0));
  assert.equal(await db.expenses.countDocuments({ canceled: true }), 1);
  await request(app)
    .patch(editUrl)
    .auth(f.alice.token, { type: "bearer" })
    .set("Idempotency-Key", randomUUID())
    .send({ ...edited, expectedVersion: 5 })
    .expect(409);
});

test("stale settlement must be reviewed again; confirmed overpayment is preserved", async () => {
  const f = await fixture();
  await post(`${f.base}/expenses`, f.alice.token, f.expense).expect(201);
  const { body: pending } = await post(`${f.base}/settlements`, f.bob.token, {
    from: f.b,
    to: f.a,
    amountMinor: 80,
    acknowledgeOverpayment: true,
    date: "2026-10-08",
    ledgerVersion: 3,
  }).expect(201);
  await post(`${f.base}/expenses`, f.alice.token, {
    ...f.expense,
    expectedVersion: 3,
  }).expect(201);
  const url = `${f.base}/settlements/${pending.settlement.id}/confirm`;
  await post(url, f.alice.token, { reviewedVersion: 3 }).expect(409);
  await post(url, f.alice.token, { reviewedVersion: 4 }).expect(200);
  const plan = await get(`${f.base}/settlements/plan`, f.bob.token).expect(200);
  assert.equal(plan.body.transfers[0].amountMinor, 20);
  const { body: overpay } = await post(`${f.base}/settlements`, f.bob.token, {
    from: f.b,
    to: f.a,
    amountMinor: 30,
    date: "2026-10-08",
    ledgerVersion: 5,
    acknowledgeOverpayment: true,
  }).expect(201);
  await post(
    `${f.base}/settlements/${overpay.settlement.id}/confirm`,
    f.alice.token,
    { reviewedVersion: 5 },
  ).expect(200);
  const after = await get(`${f.base}/settlements/plan`, f.bob.token).expect(
    200,
  );
  assert.equal(after.body.transfers[0].from, f.a);
  assert.equal(after.body.transfers[0].amountMinor, 10);
});

test("concurrent pending settlements and concurrent decisions are serialized", async () => {
  const f = await fixture();
  await post(`${f.base}/expenses`, f.alice.token, f.expense).expect(201);
  const payload = {
    from: f.b,
    to: f.a,
    amountMinor: 20,
    date: "2026-10-08",
    ledgerVersion: 3,
  };
  const creates = await Promise.all([
    post(`${f.base}/settlements`, f.bob.token, payload),
    post(`${f.base}/settlements`, f.bob.token, payload),
  ]);
  assert.deepEqual(creates.map((r) => r.status).sort(), [201, 409]);
  const settlementId = creates.find((r) => r.status === 201)!.body.settlement
    .id;
  const decisions = await Promise.all([
    post(`${f.base}/settlements/${settlementId}/confirm`, f.alice.token, {
      reviewedVersion: 3,
    }),
    post(`${f.base}/settlements/${settlementId}/reject`, f.alice.token, {
      reason: "Chưa nhận tiền",
    }),
  ]);
  assert.deepEqual(decisions.map((r) => r.status).sort(), [200, 409]);
  assert.equal(
    await db.activity.countDocuments({
      entityId: settlementId,
      action: { $in: ["settlement.confirmed", "settlement.rejected"] },
    }),
    1,
  );
});

test("rejection needs a reason, preserves balances and releases sender pending slot", async () => {
  const f = await fixture();
  await post(`${f.base}/expenses`, f.alice.token, f.expense).expect(201);
  const input = {
    from: f.b,
    to: f.a,
    amountMinor: 20,
    date: "2026-10-08",
    ledgerVersion: 3,
  };
  await post(`${f.base}/settlements`, f.alice.token, input).expect(403);
  const { body: pending } = await post(
    `${f.base}/settlements`,
    f.bob.token,
    input,
  ).expect(201);
  const url = `${f.base}/settlements/${pending.settlement.id}/reject`;
  await post(url, f.alice.token, { reason: " " }).expect(400);
  await post(url, f.alice.token, { reason: "Chưa nhận tiền" }).expect(200);
  const balances = await get(`${f.base}/balances`, f.alice.token).expect(200);
  assert.equal(balances.body.ledgerVersion, 3);
  assert.equal(
    balances.body.balances.find((b: any) => b.memberId === f.a).balanceMinor,
    50,
  );
  await post(`${f.base}/settlements`, f.bob.token, input).expect(201);
});

test("reports filter dates, exclude canceled totals, preserve history and escape CSV formulas", async () => {
  const f = await fixture();
  const { body: first } = await post(`${f.base}/expenses`, f.alice.token, {
    ...f.expense,
    title: "=1+1",
  }).expect(201);
  await post(`${f.base}/expenses`, f.alice.token, {
    ...f.expense,
    date: "2026-10-09",
    expectedVersion: 3,
  }).expect(201);
  await post(`${f.base}/expenses/${first.expense.id}/cancel`, f.alice.token, {
    expectedVersion: 4,
    reason: "Hủy khoản ghi sai",
  }).expect(200);
  const { body } = await get(
    `${f.base}/reports?from=2026-10-08&to=2026-10-08`,
    f.alice.token,
  ).expect(200);
  assert.equal(body.totalExpenseMinor, "0");
  assert.equal(body.canceledExpenseCount, 1);
  assert.equal(body.expenses.length, 1);
  assert.equal(
    body.currentBalances.find((b: any) => b.memberId === f.a).balanceMinor,
    50,
  );
  const csv = await get(`${f.base}/reports/export`, f.alice.token).expect(200);
  assert.ok(csv.text.includes('"\'=1+1"'));
  await get(
    `${f.base}/reports?from=2026-10-10&to=2026-10-08`,
    f.alice.token,
  ).expect(400);
});

test("attachments validate type, require group membership and cannot cross groups", async () => {
  const f = await fixture();
  const base64 =
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aWQAAAABJRU5ErkJggg==";
  const { body: attachment } = await post(
    `${f.base}/attachments`,
    f.bob.token,
    { name: "receipt.png", mimeType: "image/png", base64 },
  ).expect(201);
  await get(`${f.base}/attachments/${attachment.id}`, f.alice.token).expect(
    200,
  );
  const eve = await login("eve@example.com");
  await get(`${f.base}/attachments/${attachment.id}`, eve.token).expect(404);
  await post(`${f.base}/attachments`, f.bob.token, {
    name: "fake.png",
    mimeType: "image/png",
    base64: Buffer.from("not an image").toString("base64"),
  }).expect(400);
  const { body: other } = await post("/api/groups", f.bob.token, {
    name: "Other group",
  }).expect(201);
  await get(
    `/api/groups/${other.id}/attachments/${attachment.id}`,
    f.bob.token,
  ).expect(404);
  await post(`${f.base}/settlements`, f.bob.token, {
    from: f.b,
    to: f.a,
    amountMinor: 1,
    date: "2026-10-08",
    ledgerVersion: 2,
    attachmentId: attachment.id,
    acknowledgeOverpayment: true,
  }).expect(201);
});

test("week3: payer approvals gate creation, financial edits include removed payer, cancellation preserves old ledger", async () => {
  const f = await fixture();
  const payload = {
    ...f.expense,
    payers: [
      { memberId: f.a, amountMinor: 60 },
      { memberId: f.b, amountMinor: 40 },
    ],
  };
  const created = await post(
    `${f.base}/expenses`,
    f.alice.token,
    payload,
  ).expect(201);
  const id = created.body.expense.id,
    url = `${f.base}/expenses/${id}`;
  assert.equal(created.body.expense.effective, false);
  assert.equal(created.body.ledgerVersion, 2);
  assert.ok(
    (await get(`${f.base}/balances`, f.alice.token)).body.balances.every(
      (b: any) => b.balanceMinor === 0,
    ),
  );
  await post(`${url}/decision`, f.alice.token, {
    revision: 1,
    decision: "approve",
  }).expect(403);
  const votes = await Promise.all([
    post(`${url}/decision`, f.bob.token, { revision: 1, decision: "approve" }),
    post(`${url}/decision`, f.bob.token, { revision: 1, decision: "approve" }),
  ]);
  assert.deepEqual(votes.map((r) => r.status).sort(), [200, 409]);
  assert.equal(
    (await get(`${f.base}/balances`, f.alice.token)).body.balances.find(
      (b: any) => b.memberId === f.a,
    ).balanceMinor,
    10,
  );
  const edit = {
    ...f.expense,
    expectedVersion: 3,
    reason: "Alice trả toàn bộ",
  };
  const proposed = await request(app)
    .patch(url)
    .auth(f.alice.token, { type: "bearer" })
    .set("Idempotency-Key", randomUUID())
    .send(edit)
    .expect(200);
  assert.deepEqual(
    proposed.body.expense.proposal.required.sort(),
    [f.a, f.b].sort(),
  );
  assert.equal(proposed.body.expense.payers.length, 2);
  await post(`${url}/decision`, f.bob.token, {
    revision: 2,
    decision: "reject",
    reason: "Chưa đúng",
  }).expect(200);
  assert.equal(
    (await get(`${f.base}/balances`, f.alice.token)).body.ledgerVersion,
    3,
  );
  await post(`${url}/cancel`, f.alice.token, {
    expectedVersion: 3,
    reason: "Hủy hóa đơn",
  }).expect(200);
  assert.equal((await get(url, f.alice.token)).body.canceled, false);
  await post(`${url}/decision`, f.bob.token, {
    revision: 2,
    decision: "approve",
  }).expect(409);
  await post(`${url}/decision`, f.bob.token, {
    revision: 3,
    decision: "approve",
  }).expect(200);
  assert.ok(
    (await get(`${f.base}/balances`, f.alice.token)).body.balances.every(
      (b: any) => b.balanceMinor === 0,
    ),
  );
});

test("week3: owner cannot create on behalf of payers or edit another creator's invoice", async () => {
  const f = await fixture();
  const payload = {
    ...f.expense,
    payers: [{ memberId: f.b, amountMinor: 100 }],
  };
  await post(`${f.base}/expenses`, f.alice.token, payload).expect(403);
  const created = await post(`${f.base}/expenses`, f.bob.token, payload).expect(
    201,
  );
  await post(
    `${f.base}/expenses/${created.body.expense.id}/cancel`,
    f.alice.token,
    { expectedVersion: 3, reason: "Quản lý hủy hộ" },
  ).expect(403);
  await request(app)
    .patch(`${f.base}/expenses/${created.body.expense.id}`)
    .auth(f.alice.token, { type: "bearer" })
    .set("Idempotency-Key", randomUUID())
    .send({ ...payload, expectedVersion: 3, reason: "Sửa hộ" })
    .expect(403);
});

test("week3: partial payer rejection and withdrawal never enter balances or report totals", async () => {
  const f = await fixture();
  const created = await post(`${f.base}/expenses`, f.alice.token, {
    ...f.expense,
    payers: [
      { memberId: f.a, amountMinor: 60 },
      { memberId: f.b, amountMinor: 40 },
    ],
  }).expect(201);
  const url = `${f.base}/expenses/${created.body.expense.id}`;
  await post(`${url}/decision`, f.bob.token, {
    revision: 1,
    decision: "reject",
  }).expect(400);
  await post(`${url}/decision`, f.bob.token, {
    revision: 1,
    decision: "reject",
    reason: "Không trả khoản này",
  }).expect(200);
  assert.equal(
    (await get(`${f.base}/reports`, f.alice.token)).body.totalExpenseMinor,
    "0",
  );
  const edited = await request(app)
    .patch(url)
    .auth(f.alice.token, { type: "bearer" })
    .set("Idempotency-Key", randomUUID())
    .send({
      ...f.expense,
      payers: [
        { memberId: f.a, amountMinor: 60 },
        { memberId: f.b, amountMinor: 40 },
      ],
      reason: "Gửi lại",
    })
    .expect(200);
  await post(`${url}/decision`, f.alice.token, {
    revision: edited.body.expense.revision,
    decision: "withdraw",
    reason: "Kiểm tra lại",
  }).expect(200);
  assert.equal(
    (await get(`${f.base}/balances`, f.alice.token)).body.ledgerVersion,
    2,
  );
});

test("week3: sender cancellation and two-party adjustment preserve original and reverse once", async () => {
  const f = await fixture();
  await post(`${f.base}/expenses`, f.alice.token, f.expense).expect(201);
  const payload = {
    from: f.b,
    to: f.a,
    amountMinor: 20,
    date: "2026-10-08",
    ledgerVersion: 3,
  };
  const created = await post(
    `${f.base}/settlements`,
    f.bob.token,
    payload,
  ).expect(201);
  const url = `${f.base}/settlements/${created.body.settlement.id}`;
  await post(`${url}/adjust`, f.alice.token, {
    action: "cancel",
    reason: "Hủy hộ",
    expectedVersion: 3,
  }).expect(409);
  await post(`${url}/adjust`, f.bob.token, {
    action: "cancel",
    reason: "Nhập nhầm",
    expectedVersion: 3,
  }).expect(200);
  await post(`${url}/confirm`, f.alice.token, { reviewedVersion: 3 }).expect(
    409,
  );
  const second = await post(
    `${f.base}/settlements`,
    f.bob.token,
    payload,
  ).expect(201);
  const secondUrl = `${f.base}/settlements/${second.body.settlement.id}`;
  await post(`${secondUrl}/confirm`, f.alice.token, {
    reviewedVersion: 3,
  }).expect(200);
  const proposed = await post(`${secondUrl}/adjust`, f.bob.token, {
    action: "request",
    reason: "Ghi trùng tiền thực tế",
    expectedVersion: 4,
  }).expect(200);
  const decision = {
    action: "approve",
    adjustmentId: proposed.body.settlement.adjustment.id,
    expectedVersion: 4,
  };
  await post(`${secondUrl}/adjust`, f.bob.token, decision).expect(403);
  const key = randomUUID();
  const done = await post(
    `${secondUrl}/adjust`,
    f.alice.token,
    decision,
    key,
  ).expect(200);
  await post(`${secondUrl}/adjust`, f.alice.token, decision, key).expect(200);
  assert.equal(done.body.ledgerVersion, 5);
  assert.equal(done.body.settlement.status, "confirmed");
  assert.equal(done.body.settlement.amountMinor, 20);
  assert.equal(done.body.settlement.adjusted, true);
  assert.equal(
    (await get(`${f.base}/balances`, f.alice.token)).body.balances.find(
      (b: any) => b.memberId === f.a,
    ).balanceMinor,
    50,
  );
  assert.equal(
    (await get(`${f.base}/reports`, f.alice.token)).body
      .totalConfirmedSettlementMinor,
    "0",
  );
});

test("week3: archive blocks writes and pending requests, deactivation protects debt, owner transfer preserves authority", async () => {
  const f = await fixture();
  await post(`${f.base}/expenses`, f.alice.token, f.expense).expect(201);
  await post(`${f.base}/lifecycle`, f.alice.token, {
    action: "deactivate",
    memberId: f.b,
    reason: "Rời nhóm",
    expectedVersion: 3,
  }).expect(409);
  const settlement = await post(`${f.base}/settlements`, f.bob.token, {
    from: f.b,
    to: f.a,
    amountMinor: 50,
    date: "2026-10-08",
    ledgerVersion: 3,
  }).expect(201);
  await post(`${f.base}/lifecycle`, f.alice.token, {
    action: "archive",
    reason: "Kết thúc",
    expectedVersion: 3,
    acknowledgeBalance: true,
  }).expect(409);
  await post(
    `${f.base}/settlements/${settlement.body.settlement.id}/confirm`,
    f.alice.token,
    { reviewedVersion: 3 },
  ).expect(200);
  await post(`${f.base}/lifecycle`, f.alice.token, {
    action: "archive",
    reason: "Kết thúc",
    expectedVersion: 4,
  }).expect(200);
  await post(`${f.base}/expenses`, f.alice.token, {
    ...f.expense,
    expectedVersion: 5,
  }).expect(409);
  await get(`${f.base}/reports`, f.bob.token).expect(200);
  await post(`${f.base}/lifecycle`, f.bob.token, {
    action: "reopen",
    reason: "Mở lại",
    expectedVersion: 5,
  }).expect(403);
  await post(`${f.base}/lifecycle`, f.alice.token, {
    action: "reopen",
    reason: "Mở lại",
    expectedVersion: 5,
  }).expect(200);
  await post(`${f.base}/lifecycle`, f.alice.token, {
    action: "transfer",
    memberId: f.b,
    reason: "Bàn giao",
    expectedVersion: 6,
  }).expect(200);
  assert.equal(
    (await get(f.base, f.bob.token)).body.members.find((m: any) => m.id === f.b)
      .role,
    "owner",
  );
  await post(`${f.base}/lifecycle`, f.bob.token, {
    action: "deactivate",
    memberId: f.a,
    reason: "Rời nhóm",
    expectedVersion: 7,
  }).expect(200);
  await get(`${f.base}/ledger`, f.alice.token).expect(404);
});

test("week3: report export rejects changed snapshot and contains metadata and scoped records", async () => {
  const f = await fixture();
  await post(`${f.base}/expenses`, f.alice.token, f.expense).expect(201);
  const report = await get(`${f.base}/reports`, f.alice.token).expect(200);
  const csv = await get(
    `${f.base}/reports/export?expectedRevision=${report.body.revision}&kind=expenses`,
    f.alice.token,
  ).expect(200);
  assert.ok(csv.text.includes("Test group"));
  assert.ok(csv.text.includes('"VND"'));
  assert.ok(csv.text.includes('"ledgerVersion"'));
  await post(`${f.base}/members`, f.alice.token, { name: "New" }).expect(201);
  await get(
    `${f.base}/reports/export?expectedRevision=${report.body.revision}`,
    f.alice.token,
  ).expect(409);
  const empty = await get(
    `${f.base}/reports/export?category=nonexistent`,
    f.alice.token,
  ).expect(200);
  assert.ok(empty.text.includes('"scope"'));
});

test("week3: overpayment requires acknowledgement and distinct duplicate transfers remain possible", async () => {
  const f = await fixture();
  await post(`${f.base}/expenses`, f.alice.token, f.expense).expect(201);
  const payload = {
    from: f.b,
    to: f.a,
    amountMinor: 60,
    date: "2026-10-09",
    ledgerVersion: 3,
  };
  const denied = await post(
    `${f.base}/settlements`,
    f.bob.token,
    payload,
  ).expect(409);
  assert.equal(denied.body.error.code, "OVERPAYMENT_ACK_REQUIRED");
  const first = await post(`${f.base}/settlements`, f.bob.token, {
    ...payload,
    acknowledgeOverpayment: true,
  }).expect(201);
  await post(`${f.base}/settlements`, f.bob.token, {
    ...payload,
    acknowledgeOverpayment: true,
  }).expect(409);
  const second = await post(`${f.base}/settlements`, f.bob.token, {
    ...payload,
    acknowledgeOverpayment: true,
    acknowledgeDuplicate: true,
  }).expect(201);
  assert.notEqual(first.body.settlement.id, second.body.settlement.id);
  await post(
    `${f.base}/settlements/${first.body.settlement.id}/confirm`,
    f.alice.token,
    { reviewedVersion: 3 },
  ).expect(200);
  assert.equal(
    (await get(`${f.base}/balances`, f.alice.token)).body.balances.find(
      (b: any) => b.memberId === f.b,
    ).balanceMinor,
    10,
  );
});

test("week3: Google OAuth validates state, PKCE, verified identity and replay", async () => {
  await request(app).get("/api/auth/google/status").expect({ enabled: false });
  await request(app).get("/api/auth/google/start").expect(503);
  const google = createApp(
    db,
    {
      ...config,
      GOOGLE_CLIENT_ID: "test-client",
      GOOGLE_CLIENT_SECRET: "test-secret",
      GOOGLE_REDIRECT_URI: "http://localhost:5173/api/auth/google/callback",
      GOOGLE_FRONTEND_URL: "http://localhost:5173",
    },
    { async send() {} },
  );
  const start = await request(google).get("/api/auth/google/start").expect(302),
    url = new URL(start.headers.location),
    state = url.searchParams.get("state")!;
  assert.equal(url.searchParams.get("code_challenge_method"), "S256");
  assert.equal(url.searchParams.get("scope"), "openid email profile");
  await request(google)
    .get(`/api/auth/google/callback?state=${state}&code=test-code`)
    .expect(400);
  const realFetch = globalThis.fetch;
  let count = 0;
  globalThis.fetch = async (input, init) => {
    count++;
    if (String(input).endsWith("/token")) {
      assert.ok(String(init?.body).includes("code_verifier="));
      return new Response(
        JSON.stringify({ access_token: "fake-google-token" }),
        { status: 200 },
      );
    }
    return new Response(
      JSON.stringify({
        sub: "google-test-user",
        email: "google@example.com",
        email_verified: true,
        name: "Google user",
      }),
      { status: 200 },
    );
  };
  try {
    const cookie = start.headers["set-cookie"][0].split(";")[0];
    const result = await request(google)
      .get(`/api/auth/google/callback?state=${state}&code=test-code`)
      .set("Cookie", cookie)
      .expect(302);
    const token = new URLSearchParams(
      new URL(result.headers.location).hash.slice(1),
    ).get("token")!;
    assert.equal(
      (await get("/api/auth/me", token).expect(200)).body.email,
      "google@example.com",
    );
    assert.equal(count, 2);
    await request(google)
      .get(`/api/auth/google/callback?state=${state}&code=test-code`)
      .set("Cookie", cookie)
      .expect(400);
    assert.equal(count, 2);
  } finally {
    globalThis.fetch = realFetch;
  }
});

test("week3: encrypted backup restore drill preserves effective ledger and rejects tampering", async () => {
  const f = await fixture();
  await post(`${f.base}/expenses`, f.alice.token, f.expense).expect(201);
  const key = "a".repeat(64),
    backup = await backupDatabase(db, key);
  assert.ok(!backup.toString().includes("alice@example.com"));
  const target = db.client.db(
    `splitwise_test_restore_${randomUUID().replaceAll("-", "")}`,
  );
  try {
    const corrupt = Buffer.from(backup);
    corrupt[corrupt.length - 1] ^= 1;
    await assert.rejects(() => restoreDatabase(target, corrupt, key));
    assert.equal((await target.listCollections().toArray()).length, 0);
    await restoreDatabase(target, backup, key);
    for (const name of [
      "groups",
      "users",
      "expenses",
      "settlements",
      "activity",
    ])
      assert.deepEqual(
        await target.collection(name).find({}).sort({ _id: 1 }).toArray(),
        await db.db.collection(name).find({}).sort({ _id: 1 }).toArray(),
      );
    await assert.rejects(() => restoreDatabase(target, backup, key), /empty/);
  } finally {
    await target.dropDatabase();
  }
});

test("week3: 1000 expenses and 10 concurrent authenticated readers meet local p95 budget", async () => {
  const f = await fixture();
  const created = await post(
    `${f.base}/expenses`,
    f.alice.token,
    f.expense,
  ).expect(201);
  const original = await db.expenses.findOne({ _id: created.body.expense.id });
  assert.ok(original);
  await db.expenses.insertMany(
    Array.from({ length: 999 }, () => ({ ...original, _id: randomUUID() })),
  );
  const loadUser = await db.users.findOne({ _id: f.alice.user.id });
  assert.ok(loadUser);
  const sessions = [];
  for (let i = 0; i < 10; i++)
    sessions.push(
      await transaction(db, (session) => issueSession(db, loadUser, session)),
    );
  const timings: number[] = [];
  const paths = ["expenses?limit=30", "balances", "reports"];
  await Promise.all(
    sessions.map(async (reader) => {
      for (let i = 0; i < 6; i++) {
        const started = performance.now();
        await get(
          `${f.base}/${paths[i % paths.length]}`,
          reader.accessToken,
        ).expect(200);
        timings.push(performance.now() - started);
      }
    }),
  );
  timings.sort((a, b) => a - b);
  const p95 = timings[Math.ceil(timings.length * 0.95) - 1];
  console.log(
    `Local load: 1000 expenses, 10 concurrent readers, ${timings.length} requests, p95=${p95.toFixed(1)}ms`,
  );
  assert.ok(p95 < 2000, `p95 ${p95}ms exceeds 2000ms`);
});

test("removed viewer role is rejected; legacy readers retain restrictions until owner changes role", async () => {
  const f = await fixture();
  const role = (value: string, version: number, token = f.alice.token) =>
    request(app)
      .patch(`${f.base}/members/${f.b}/role`)
      .auth(token, { type: "bearer" })
      .set("Idempotency-Key", randomUUID())
      .send({ role: value, expectedVersion: version });
  await role("viewer", 2).expect(400);
  await role("admin", 2, f.bob.token).expect(403);
  await role("admin", 2).expect(200);
  await role("member", 3).expect(200);
  await role("viewer", 4).expect(400);
  // Only seed the retired role in the isolated test database.
  await db.groups.updateOne(
    { _id: f.group.id, "members.id": f.b },
    { $set: { "members.$.role": "viewer" } },
  );
  await get(f.base, f.bob.token).expect(200);
  await post(`${f.base}/expenses`, f.bob.token, {
    ...f.expense,
    expectedVersion: 4,
  }).expect(403);
  await role("member", 4).expect(200);
});

test("rename requires manager and reason, preserves member identity and expense history", async () => {
  const f = await fixture();
  const created = await post(
    `${f.base}/expenses`,
    f.alice.token,
    f.expense,
  ).expect(201);
  const before = await db.expenses.findOne({ _id: created.body.expense.id });
  const input = {
    action: "rename",
    memberId: f.b,
    name: "  Bình Nguyễn  ",
    reason: "Sửa tên nhập sai",
    expectedVersion: 3,
  };
  await post(`${f.base}/lifecycle`, f.bob.token, input).expect(403);
  await post(`${f.base}/lifecycle`, f.alice.token, {
    ...input,
    reason: " ",
  }).expect(400);
  await post(`${f.base}/lifecycle`, f.alice.token, input).expect(200);
  const group = await db.groups.findOne({ _id: f.group.id });
  const member = group!.members.find((m) => m.id === f.b)!;
  assert.equal(member.name, "Bình Nguyễn");
  assert.equal(member.userId, f.bob.user.id);
  assert.equal(member.id, f.b);
  assert.deepEqual(
    await db.expenses.findOne({ _id: created.body.expense.id }),
    before,
  );
});
test("removed quick access routes and recovery payloads are unavailable; existing guest sessions are rejected", async () => {
  const f = await fixture();
  for (const path of [
    "guest",
    "recover",
    "preview",
    "claim",
    `groups/${f.group.id}/links`,
    `groups/${f.group.id}/links/${randomUUID()}/revoke`,
  ])
    await post(`/api/access/${path}`, f.alice.token, {}).expect(404);
  await get(`/api/access/groups/${f.group.id}/links`, f.alice.token).expect(
    404,
  );
  await request(app)
    .post("/api/auth/otp/verify")
    .send({
      email: "alice@example.com",
      code: "123456",
      recoveryKey: "a".repeat(43),
    })
    .expect(400);
  await db.users.updateOne({ _id: f.bob.user.id }, { $set: { guest: true } });
  await get("/api/auth/me", f.bob.token).expect(401);
  await get(f.base, f.bob.token).expect(401);
  await get("/api/auth/me", f.alice.token).expect(200);
});
