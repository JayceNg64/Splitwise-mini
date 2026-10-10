import { randomUUID } from "node:crypto";
import type { Request, Response } from "express";
import { z } from "zod";
import type { Database } from "../../database/client.js";
import { page } from "../../database/page.js";
import { ensure } from "../../shared/errors.js";
import { param, idempotencyKey } from "../../shared/http.js";
import { pagination, versionBody } from "../../shared/schema.js";
import { publicDoc } from "../../shared/serialize.js";
import { balancesOf } from "../../shared/settlement-core.js";
import {
  attachmentSchema,
  upload,
} from "../attachments/attachments.service.js";
import { expenseSchema } from "../expenses/expenses.schema.js";
import { expenseFilter, expenseQuery } from "../expenses/expenses.query.js";
import { expenseService } from "../expenses/expenses.service.js";
import {
  inviteSchema,
  invitationQuery,
  invitationService,
} from "../members/invitations.service.js";
import { report, reportCsv, reportSchema } from "../reports/reports.service.js";
import {
  confirmSchema,
  planSchema,
  rejectSchema,
  settlementSchema,
} from "../settlements/settlements.schema.js";
import { settlementService } from "../settlements/settlements.service.js";
import { adjustmentService } from "../settlements/adjustments.service.js";
import { authorizedGroup, snapshot } from "./groups.repository.js";
import {
  createGroupSchema,
  newMemberSchema,
  roleSchema,
  updateGroupSchema,
} from "./groups.schema.js";
import { planInWorker } from "../../shared/plan-worker.js";
import { groupService } from "./groups.service.js";
import { lifecycleService } from "./lifecycle.service.js";

export function groupController(db: Database) {
  // Ephemeral results are scoped to the initiating account and group, with bounded retention.
  const jobs = new Map<
    string,
    {
      userId: string;
      groupId: string;
      expiresAt: number;
      result?: unknown;
      error?: Error;
    }
  >();

  const groups = groupService(db),
    expenses = expenseService(db),
    settlements = settlementService(db),
    invitations = invitationService(db);
  return {
    lifecycle: async (req: Request, res: Response) => {
      const input = z
        .object({
          action: z.enum([
            "archive",
            "reopen",
            "deactivate",
            "reactivate",
            "transfer",
            "rename",
          ]),
          memberId: z.string().uuid().optional(),
          name: z.string().trim().min(1).max(100).optional(),
          expectedVersion: z.number().int().positive(),
          reason: z.string().trim().min(1).max(1000),
          acknowledgeBalance: z.boolean().optional(),
        })
        .strict()
        .parse(req.body);
      res.json(
        await lifecycleService(db)(
          req.user,
          param(req, "groupId"),
          idempotencyKey(req),
          input,
        ),
      );
    },
    expenseDecision: async (req: Request, res: Response) => {
      const input = z
        .object({
          revision: z.number().int().positive(),
          decision: z.enum(["approve", "reject", "withdraw"]),
          reason: z.string().trim().max(1000).optional(),
        })
        .strict()
        .parse(req.body);
      res.json(
        await expenses.decide(
          req.user,
          param(req, "groupId"),
          param(req, "expenseId"),
          idempotencyKey(req),
          input,
        ),
      );
    },
    adjustment: async (req: Request, res: Response) => {
      const input = z
        .object({
          action: z.enum([
            "cancel",
            "request",
            "approve",
            "reject",
            "withdraw",
          ]),
          reason: z.string().trim().max(1000).optional(),
          adjustmentId: z.string().uuid().optional(),
          expectedVersion: z.number().int().positive(),
        })
        .strict()
        .parse(req.body);
      res.json(
        await adjustmentService(db)(
          req.user,
          param(req, "groupId"),
          param(req, "settlementId"),
          idempotencyKey(req),
          input,
        ),
      );
    },
    list: async (req: Request, res: Response) => {
      const { limit, offset } = pagination.strict().parse(req.query);
      res.json(
        await page(
          db,
          db.groups,
          {
            members: {
              $elemMatch: { userId: req.user._id, inactive: { $ne: true } },
            },
          },
          { createdAt: -1, _id: 1 },
          { limit, offset },
        ),
      );
    },
    create: async (req: Request, res: Response) => {
      res
        .status(201)
        .json(
          await groups.create(
            req.user,
            idempotencyKey(req),
            createGroupSchema.parse(req.body),
          ),
        );
    },
    get: async (req: Request, res: Response) => {
      res.json(
        publicDoc(await authorizedGroup(db, param(req, "groupId"), req.user)),
      );
    },
    update: async (req: Request, res: Response) => {
      res.json(
        await groups.update(
          req.user,
          param(req, "groupId"),
          idempotencyKey(req),
          updateGroupSchema.parse(req.body),
        ),
      );
    },
    ledger: async (req: Request, res: Response) => {
      const ledger = await snapshot(db, param(req, "groupId"), req.user);
      res.json({
        group: publicDoc(ledger.group),
        expenses: ledger.expenses.map(publicDoc),
        settlements: ledger.settlements.map(publicDoc),
        ledgerVersion: ledger.group.ledgerVersion,
      });
    },
    members: async (req: Request, res: Response) => {
      const group = await authorizedGroup(db, param(req, "groupId"), req.user);
      res.json({ items: group.members, ledgerVersion: group.ledgerVersion });
    },
    addMember: async (req: Request, res: Response) => {
      res
        .status(201)
        .json(
          await groups.addMember(
            req.user,
            param(req, "groupId"),
            idempotencyKey(req),
            newMemberSchema.parse(req.body),
          ),
        );
    },
    role: async (req: Request, res: Response) => {
      res.json(
        await groups.changeRole(
          req.user,
          param(req, "groupId"),
          param(req, "memberId"),
          idempotencyKey(req),
          roleSchema.parse(req.body),
        ),
      );
    },
    invite: async (req: Request, res: Response) => {
      res
        .status(201)
        .json(
          await invitations.create(
            req.user,
            param(req, "groupId"),
            idempotencyKey(req),
            inviteSchema.parse(req.body),
          ),
        );
    },
    invitations: async (req: Request, res: Response) => {
      res.json(
        await invitations.list(
          req.user,
          param(req, "groupId"),
          invitationQuery.parse(req.query),
        ),
      );
    },
    revokeInvitation: async (req: Request, res: Response) => {
      z.object({})
        .strict()
        .parse(req.body ?? {});
      res.json(
        await invitations.revoke(
          req.user,
          param(req, "groupId"),
          param(req, "invitationId"),
          idempotencyKey(req),
        ),
      );
    },
    expenses: async (req: Request, res: Response) => {
      const groupId = param(req, "groupId");
      const query = expenseQuery.parse(req.query);
      res.json(
        await page(
          db,
          db.expenses,
          expenseFilter(groupId, query),
          { date: -1, _id: 1 },
          { limit: query.limit, offset: query.offset },
        ),
      );
    },
    expense: async (req: Request, res: Response) => {
      const groupId = param(req, "groupId"),
        expenseId = param(req, "expenseId");
      const expense = await db.expenses.findOne({ _id: expenseId, groupId });
      ensure(expense, 404, "EXPENSE_NOT_FOUND", "Không tìm thấy khoản chi.");
      const history = await db.activity
        .find({ groupId, entityId: expenseId })
        .sort({ at: -1, _id: 1 })
        .limit(100)
        .toArray();
      res.json({ ...publicDoc(expense), history: history.map(publicDoc) });
    },
    createExpense: async (req: Request, res: Response) => {
      res
        .status(201)
        .json(
          await expenses.save(
            req.user,
            param(req, "groupId"),
            idempotencyKey(req),
            expenseSchema.parse(req.body),
          ),
        );
    },
    updateExpense: async (req: Request, res: Response) => {
      res.json(
        await expenses.save(
          req.user,
          param(req, "groupId"),
          idempotencyKey(req),
          expenseSchema.parse(req.body),
          param(req, "expenseId"),
        ),
      );
    },
    cancelExpense: async (req: Request, res: Response) => {
      res.json(
        await expenses.cancel(
          req.user,
          param(req, "groupId"),
          param(req, "expenseId"),
          idempotencyKey(req),
          versionBody
            .extend({ reason: z.string().trim().min(1).max(1000) })
            .parse(req.body).expectedVersion,
          req.body.reason,
        ),
      );
    },
    balances: async (req: Request, res: Response) => {
      const { group, expenses, settlements } = await snapshot(
        db,
        param(req, "groupId"),
        req.user,
      );
      res.json({
        balances: balancesOf(group, expenses, settlements),
        ledgerVersion: group.ledgerVersion,
      });
    },
    plan: async (req: Request, res: Response) => {
      const options = planSchema.parse({
        ...req.query,
        mode: req.query.mode ?? "min-transfers",
      });
      const { group, expenses, settlements } = await snapshot(
        db,
        param(req, "groupId"),
        req.user,
      );
      for (const [id, job] of jobs)
        if (job.expiresAt < Date.now()) jobs.delete(id);
      ensure(
        jobs.size < 100,
        503,
        "SOLVER_BUSY",
        "Bộ tính đang bận. Hãy thử lại.",
      );
      ensure(
        options.mode !== "collector" ||
          group.members.some(
            (m) =>
              m.id === options.collectorId &&
              !m.inactive &&
              m.role !== "viewer",
          ),
        400,
        "INVALID_COLLECTOR",
        "Chọn thành viên đang hoạt động làm người gom.",
      );
      const id = randomUUID(),
        job: {
          userId: string;
          groupId: string;
          expiresAt: number;
          result?: unknown;
          error?: Error;
        } = {
          userId: req.user._id,
          groupId: group._id,
          expiresAt: Date.now() + 60000,
        };
      jobs.set(id, job);
      const pending = planInWorker(
        balancesOf(group, expenses, settlements),
        options,
      )
        .then((result) => {
          job.result = {
            ...result,
            ledgerVersion: group.ledgerVersion,
            pendingSettlements: settlements
              .filter((s) => s.status === "pending")
              .map(publicDoc),
          };
        })
        .catch((error) => {
          job.error = error;
        });
      let timer: ReturnType<typeof setTimeout> | undefined;
      await Promise.race([
        pending,
        new Promise((resolve) => {
          timer = setTimeout(resolve, 750);
        }),
      ]);
      if (timer) clearTimeout(timer);
      if (job.error) {
        jobs.delete(id);
        throw job.error;
      }
      if (job.result) {
        jobs.delete(id);
        res.json(job.result);
      } else
        res
          .status(202)
          .json({
            status: "processing",
            pollUrl: `/groups/${group._id}/settlements/plan/jobs/${id}`,
            ledgerVersion: group.ledgerVersion,
          });
    },
    planJob: async (req: Request, res: Response) => {
      const job = jobs.get(param(req, "jobId"));
      ensure(
        job &&
          job.expiresAt > Date.now() &&
          job.userId === req.user._id &&
          job.groupId === param(req, "groupId"),
        404,
        "PLAN_NOT_FOUND",
        "Phiên tính đã hết hạn. Hãy tính lại.",
      );
      if (job.error) throw job.error;
      if (job.result) res.json(job.result);
      else
        res
          .status(202)
          .json({
            status: "processing",
            pollUrl: `/groups/${job.groupId}/settlements/plan/jobs/${param(req, "jobId")}`,
          });
    },
    settlements: async (req: Request, res: Response) => {
      const filter = pagination
        .extend({
          status: z
            .enum(["pending", "confirmed", "rejected", "canceled"])
            .optional(),
        })
        .strict()
        .parse(req.query);
      res.json(
        await page(
          db,
          db.settlements,
          {
            groupId: param(req, "groupId"),
            ...(filter.status ? { status: filter.status } : {}),
          },
          { date: -1, _id: 1 },
          { limit: filter.limit, offset: filter.offset },
        ),
      );
    },
    createSettlement: async (req: Request, res: Response) => {
      res
        .status(201)
        .json(
          await settlements.create(
            req.user,
            param(req, "groupId"),
            idempotencyKey(req),
            settlementSchema.parse(req.body),
          ),
        );
    },
    confirm: async (req: Request, res: Response) => {
      res.json(
        await settlements.resolve(
          req.user,
          param(req, "groupId"),
          param(req, "settlementId"),
          idempotencyKey(req),
          { ...confirmSchema.parse(req.body), status: "confirmed" },
        ),
      );
    },
    reject: async (req: Request, res: Response) => {
      res.json(
        await settlements.resolve(
          req.user,
          param(req, "groupId"),
          param(req, "settlementId"),
          idempotencyKey(req),
          { ...rejectSchema.parse(req.body), status: "rejected" },
        ),
      );
    },
    report: async (req: Request, res: Response) => {
      res.json(
        await report(
          db,
          param(req, "groupId"),
          req.user,
          reportSchema.parse(req.query),
        ),
      );
    },
    export: async (req: Request, res: Response) => {
      const data = await report(
        db,
        param(req, "groupId"),
        req.user,
        reportSchema.parse(req.query),
      );
      res
        .set(
          "Content-Disposition",
          'attachment; filename="splitwise-report.csv"',
        )
        .type("text/csv")
        .send(reportCsv(data));
    },
    activity: async (req: Request, res: Response) => {
      const { limit, offset } = pagination.strict().parse(req.query);
      res.json(
        await page(
          db,
          db.activity,
          { groupId: param(req, "groupId") },
          { at: -1, _id: 1 },
          { limit, offset },
        ),
      );
    },
    upload: async (req: Request, res: Response) => {
      res
        .status(201)
        .json(
          await upload(
            db,
            req.user,
            param(req, "groupId"),
            idempotencyKey(req),
            attachmentSchema.parse(req.body),
          ),
        );
    },
    attachment: async (req: Request, res: Response) => {
      const attachment = await db.attachments.findOne({
        _id: param(req, "attachmentId"),
        groupId: param(req, "groupId"),
      });
      ensure(attachment, 404, "ATTACHMENT_NOT_FOUND", "Không tìm thấy ảnh.");
      res
        .set(
          "Content-Disposition",
          `attachment; filename="attachment.${attachment.mimeType.split("/")[1]}"`,
        )
        .type(attachment.mimeType)
        .send(Buffer.from(attachment.data.buffer));
    },
  };
}
