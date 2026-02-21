import { Router } from "express";
import { z } from "zod";
import { authenticate } from "../../middleware/auth.js";
import { authorize } from "../../middleware/rbac.js";
import { assignLabel, createLabel, listLabels, removeLabel } from "./labels.service.js";

const createLabelSchema = z.object({
  name: z.string().min(1).max(80),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional()
});

const assignLabelSchema = z.object({
  labelId: z.string().uuid()
});

export const labelsRouter = Router();

labelsRouter.use(authenticate);

labelsRouter.get("/projects/:projectId/labels", async (req, res) => {
  const labels = await listLabels(req.params.projectId, req.user!);
  if (!labels) {
    return res.status(404).json({ message: "Proyecto no encontrado" });
  }

  if (labels === "FORBIDDEN") {
    return res.status(403).json({ message: "Sin acceso" });
  }

  return res.json(labels);
});

labelsRouter.post("/projects/:projectId/labels", authorize("ADMIN", "PROJECT_MANAGER", "DEVELOPER"), async (req, res) => {
  const parsed = createLabelSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ message: "Payload inválido", errors: parsed.error.flatten() });
  }

  const label = await createLabel(req.params.projectId, parsed.data, req.user!);
  if (!label) {
    return res.status(404).json({ message: "Proyecto no encontrado" });
  }

  if (label === "FORBIDDEN") {
    return res.status(403).json({ message: "Sin acceso" });
  }

  return res.status(201).json(label);
});

labelsRouter.post("/tasks/:taskId/labels", authorize("ADMIN", "PROJECT_MANAGER", "DEVELOPER"), async (req, res) => {
  const parsed = assignLabelSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ message: "Payload inválido", errors: parsed.error.flatten() });
  }

  const relation = await assignLabel(req.params.taskId, parsed.data.labelId, req.user!);
  if (!relation) {
    return res.status(404).json({ message: "Tarea o label no encontrado" });
  }

  if (relation === "FORBIDDEN") {
    return res.status(403).json({ message: "Sin acceso" });
  }

  return res.status(201).json(relation);
});

labelsRouter.delete("/tasks/:taskId/labels/:labelId", authorize("ADMIN", "PROJECT_MANAGER", "DEVELOPER"), async (req, res) => {
  const removed = await removeLabel(req.params.taskId, req.params.labelId, req.user!);
  if (!removed) {
    return res.status(404).json({ message: "Relación no encontrada" });
  }

  if (removed === "FORBIDDEN") {
    return res.status(403).json({ message: "Sin acceso" });
  }

  return res.json({ message: "Label removido" });
});
