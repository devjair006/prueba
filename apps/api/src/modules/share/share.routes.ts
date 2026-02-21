import { Router } from "express";
import { z } from "zod";
import { authenticate } from "../../middleware/auth.js";
import { authorize } from "../../middleware/rbac.js";
import {
  createProjectShareLink,
  createTaskShareLink,
  getPublicProjectByToken,
  getPublicTaskByToken,
  publicApproveTaskByToken
} from "./share.service.js";

const expiresSchema = z.object({
  expiresAt: z.coerce.date().optional()
});

const publicApprovalSchema = z.object({
  approve: z.boolean(),
  comments: z.string().max(5000).optional(),
  signatureName: z.string().min(2).max(160)
});

export const shareRouter = Router();

shareRouter.post("/tasks/:taskId/share-link", authenticate, authorize("ADMIN", "PROJECT_MANAGER", "DEVELOPER"), async (req, res) => {
  const parsed = expiresSchema.safeParse(req.body ?? {});
  if (!parsed.success) {
    return res.status(400).json({ message: "Payload inválido", errors: parsed.error.flatten() });
  }

  const token = await createTaskShareLink(req.params.taskId, req.user!, parsed.data.expiresAt);
  if (!token) {
    return res.status(404).json({ message: "Tarea no encontrada o sin acceso" });
  }

  return res.status(201).json({
    token,
    shareUrl: `/share/task/${token}`
  });
});

shareRouter.post("/projects/:projectId/share-link", authenticate, authorize("ADMIN", "PROJECT_MANAGER"), async (req, res) => {
  const parsed = expiresSchema.safeParse(req.body ?? {});
  if (!parsed.success) {
    return res.status(400).json({ message: "Payload inválido", errors: parsed.error.flatten() });
  }

  const token = await createProjectShareLink(req.params.projectId, req.user!, parsed.data.expiresAt);
  if (!token) {
    return res.status(404).json({ message: "Proyecto no encontrado o sin acceso" });
  }

  return res.status(201).json({
    token,
    shareUrl: `/share/project/${token}`
  });
});

shareRouter.get("/share/task/:token", async (req, res) => {
  const task = await getPublicTaskByToken(req.params.token);
  if (!task) {
    return res.status(404).json({ message: "Link inválido o expirado" });
  }

  return res.json(task);
});

shareRouter.get("/share/project/:token", async (req, res) => {
  const project = await getPublicProjectByToken(req.params.token);
  if (!project) {
    return res.status(404).json({ message: "Link inválido o expirado" });
  }

  return res.json(project);
});

shareRouter.post("/share/task/:token/approve", async (req, res) => {
  const parsed = publicApprovalSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ message: "Payload inválido", errors: parsed.error.flatten() });
  }

  const task = await publicApproveTaskByToken(req.params.token, {
    approve: parsed.data.approve,
    comments: parsed.data.comments,
    signatureName: parsed.data.signatureName,
    ipAddress: req.ip
  });

  if (!task) {
    return res.status(404).json({ message: "Link inválido o expirado" });
  }

  return res.json({
    message: parsed.data.approve ? "Tarea aprobada correctamente" : "Tarea rechazada",
    taskId: task.id,
    status: task.status,
    approved: task.approved
  });
});
