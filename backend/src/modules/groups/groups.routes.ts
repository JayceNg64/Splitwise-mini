import { Router } from "express";
import type { Database } from "../../database/client.js";
import { param } from "../../shared/http.js";
import { authorizedGroup } from "./groups.repository.js";
import { groupController } from "./groups.controller.js";
export function groupRoutes(db: Database) {
  const router = Router(),
    c = groupController(db);
  router.get("/", c.list);
  router.post("/", c.create);
  const scoped = Router({ mergeParams: true });
  scoped.use(async (req, _res, next) => {
    await authorizedGroup(db, param(req, "groupId"), req.user);
    next();
  });
  scoped.get("/", c.get);
  scoped.patch("/", c.update);
  scoped.post("/lifecycle", c.lifecycle);
  scoped.get("/ledger", c.ledger);
  scoped.get("/members", c.members);
  scoped.post("/members", c.addMember);
  scoped.patch("/members/:memberId/role", c.role);
  scoped.post("/invitations", c.invite);
  scoped.get("/invitations", c.invitations);
  scoped.post("/invitations/:invitationId/revoke", c.revokeInvitation);
  scoped.get("/expenses", c.expenses);
  scoped.post("/expenses", c.createExpense);
  scoped.get("/expenses/:expenseId", c.expense);
  scoped.patch("/expenses/:expenseId", c.updateExpense);
  scoped.post("/expenses/:expenseId/cancel", c.cancelExpense);
  scoped.post("/expenses/:expenseId/decision", c.expenseDecision);
  scoped.get("/balances", c.balances);
  scoped.get("/settlements/plan", c.plan);
  scoped.get("/settlements/plan/jobs/:jobId", c.planJob);
  scoped.get("/settlements", c.settlements);
  scoped.post("/settlements", c.createSettlement);
  scoped.post("/settlements/:settlementId/confirm", c.confirm);
  scoped.post("/settlements/:settlementId/reject", c.reject);
  scoped.post("/settlements/:settlementId/adjust", c.adjustment);
  scoped.get("/reports", c.report);
  scoped.get("/reports/export", c.export);
  scoped.get("/activity", c.activity);
  scoped.post("/attachments", c.upload);
  scoped.get("/attachments/:attachmentId", c.attachment);
  router.use("/:groupId", scoped);
  return router;
}
