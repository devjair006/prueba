import { Router } from "express";
import { z } from "zod";
import { authenticate } from "../../middleware/auth.js";
import { authorize } from "../../middleware/rbac.js";
import { createRule, deleteRule, listRules, updateRule } from "./rules.service.js";

const ruleActionSchema = z.object({
  type: z.enum(["EMAIL_CLIENT", "CREATE_NOTIFICATION"]),
  title: z.string().max(300).optional(),
  body: z.string().max(2000).optional(),
  audience: z.enum(["CLIENT", "PROJECT_MEMBERS"]).optional()
});

const ruleConditionSchema = z.object({
  fromStatus: z.string().optional(),
  toStatus: z.string().optional(),
  projectId: z.string().uuid().optional(),
  requiresApproval: z.boolean().optional()
});

const createRuleSchema = z.object({
  name: z.string().min(2),
  description: z.string().max(2000).optional(),
  isActive: z.boolean().optional(),
  triggerEntity: z.literal("TASK"),
  triggerEvent: z.literal("STATUS_CHANGED"),
  conditions: ruleConditionSchema.optional(),
  actions: z.array(ruleActionSchema).min(1)
});

const updateRuleSchema = z.object({
  name: z.string().min(2).optional(),
  description: z.string().max(2000).nullable().optional(),
  isActive: z.boolean().optional(),
  conditions: ruleConditionSchema.optional(),
  actions: z.array(ruleActionSchema).min(1).optional()
});

export const rulesRouter = Router();

rulesRouter.use(authenticate);
rulesRouter.use(authorize("ADMIN"));

rulesRouter.get("/rules", async (_req, res) => {
  const rules = await listRules();
  return res.json(rules);
});

rulesRouter.post("/rules", async (req, res) => {
  const parsed = createRuleSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({
      message: "Payload inválido",
      errors: parsed.error.flatten()
    });
  }

  const rule = await createRule(parsed.data, req.user!.id);
  return res.status(201).json(rule);
});

rulesRouter.patch("/rules/:ruleId", async (req, res) => {
  const parsed = updateRuleSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({
      message: "Payload inválido",
      errors: parsed.error.flatten()
    });
  }

  const rule = await updateRule(req.params.ruleId, parsed.data);
  if (!rule) {
    return res.status(404).json({ message: "Regla no encontrada" });
  }

  return res.json(rule);
});

rulesRouter.delete("/rules/:ruleId", async (req, res) => {
  const deleted = await deleteRule(req.params.ruleId);
  if (!deleted) {
    return res.status(404).json({ message: "Regla no encontrada" });
  }

  return res.json({ message: "Regla eliminada" });
});
