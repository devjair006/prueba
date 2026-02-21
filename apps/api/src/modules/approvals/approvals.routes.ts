import { Router } from "express";
import { z } from "zod";
import { authenticate } from "../../middleware/auth.js";
import { authorize } from "../../middleware/rbac.js";
import { decideTaskApproval, listApprovals } from "./approvals.service.js";

const decisionSchema = z.object({
  approve: z.boolean(),
  comments: z.string().max(5000).optional(),
  signatureName: z.string().min(2).max(160)
});

export const approvalsRouter = Router();

approvalsRouter.use(authenticate);

approvalsRouter.get("/tasks/:taskId/approvals", async (req, res) => {
  const approvals = await listApprovals(req.params.taskId, req.user!);
  if (!approvals) {
    return res.status(404).json({ message: "Tarea no encontrada o sin acceso" });
  }

  return res.json(approvals);
});

approvalsRouter.post("/tasks/:taskId/approvals", authorize("CLIENT", "ADMIN", "PROJECT_MANAGER"), async (req, res) => {
  const parsed = decisionSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ message: "Payload inválido", errors: parsed.error.flatten() });
  }

  const result = await decideTaskApproval(req.params.taskId, parsed.data, req.user!, req.ip);

  if (!result) {
    return res.status(404).json({ message: "Tarea no encontrada" });
  }

  if (result === "FORBIDDEN") {
    return res.status(403).json({ message: "Sin permisos para aprobar esta tarea" });
  }

  return res.json(result);
});
