import { Router } from "express";
import { z } from "zod";
import { authenticate } from "../../middleware/auth.js";
import { authorize } from "../../middleware/rbac.js";
import { canAccessProject, canAccessTask } from "../../utils/tenant.js";
import { listTaskActivity } from "../activity/activity.service.js";
import {
  approveAdditionalScope,
  createTask,
  getTaskById,
  listTasksByProject,
  listTimeEntries,
  moveTask,
  pauseTimer,
  startTimer,
  stopTimer,
  updateTask
} from "./tasks.service.js";

const taskPayloadSchema = z.object({
  title: z.string().min(3),
  description: z.string().optional(),
  status: z
    .enum([
      "BACKLOG",
      "TODO",
      "IN_PROGRESS",
      "IN_REVIEW",
      "READY_FOR_CLIENT",
      "DONE",
      "BLOCKED",
      "SCOPE_PENDING_APPROVAL"
    ])
    .optional(),
  priority: z.enum(["LOW", "MEDIUM", "HIGH", "URGENT"]).optional(),
  estimatedHours: z.number().nonnegative().optional(),
  assigneeId: z.string().uuid().optional(),
  startDate: z.coerce.date().optional(),
  endDate: z.coerce.date().optional(),
  dueDate: z.coerce.date().optional(),
  type: z.enum(["NORMAL", "ADDITIONAL"]).optional(),
  requiresApproval: z.boolean().optional(),
  outOfScopeReason: z.string().optional()
});

const updateTaskSchema = taskPayloadSchema
  .partial()
  .extend({
    description: z.string().nullable().optional(),
    estimatedHours: z.number().nullable().optional(),
    assigneeId: z.string().uuid().nullable().optional(),
    startDate: z.coerce.date().nullable().optional(),
    endDate: z.coerce.date().nullable().optional(),
    dueDate: z.coerce.date().nullable().optional(),
    outOfScopeReason: z.string().nullable().optional()
  })
  .omit({ title: true })
  .extend({ title: z.string().min(3).optional() });

const moveSchema = z.object({
  status: z.enum([
    "BACKLOG",
    "TODO",
    "IN_PROGRESS",
    "IN_REVIEW",
    "READY_FOR_CLIENT",
    "DONE",
    "BLOCKED",
    "SCOPE_PENDING_APPROVAL"
  ])
});

const scopeDecisionSchema = z.object({
  approve: z.boolean(),
  comments: z.string().max(5000).optional()
});

export const tasksRouter = Router();

tasksRouter.use(authenticate);

tasksRouter.get("/projects/:projectId/tasks", async (req, res) => {
  const tasks = await listTasksByProject(req.params.projectId, req.user!);
  if (!tasks) {
    return res.status(403).json({ message: "Sin acceso al proyecto" });
  }

  return res.json(tasks);
});

tasksRouter.post("/projects/:projectId/tasks", authorize("ADMIN", "PROJECT_MANAGER", "DEVELOPER", "CLIENT"), async (req, res) => {
  const parsed = taskPayloadSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ message: "Payload inválido", errors: parsed.error.flatten() });
  }

  if (req.user!.role === "CLIENT" && parsed.data.type !== "ADDITIONAL") {
    return res.status(403).json({
      message: "El cliente solo puede crear tareas adicionales (cambio de alcance)"
    });
  }

  const task = await createTask(req.params.projectId, parsed.data, req.user!);
  if (!task) {
    return res.status(403).json({ message: "Sin acceso al proyecto" });
  }

  return res.status(201).json(task);
});

tasksRouter.get("/tasks/:taskId", async (req, res) => {
  const task = await getTaskById(req.params.taskId, req.user!);
  if (!task) {
    return res.status(404).json({ message: "Tarea no encontrada o sin acceso" });
  }

  return res.json(task);
});

tasksRouter.patch("/tasks/:taskId", authorize("ADMIN", "PROJECT_MANAGER", "DEVELOPER"), async (req, res) => {
  const parsed = updateTaskSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ message: "Payload inválido", errors: parsed.error.flatten() });
  }

  try {
    const task = await updateTask(req.params.taskId, parsed.data, req.user!);
    if (!task) {
      return res.status(404).json({ message: "Tarea no encontrada o sin acceso" });
    }

    return res.json(task);
  } catch (error) {
    return res.status(400).json({ message: (error as Error).message });
  }
});

tasksRouter.post("/tasks/:taskId/move", authorize("ADMIN", "PROJECT_MANAGER", "DEVELOPER"), async (req, res) => {
  const parsed = moveSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ message: "Payload inválido", errors: parsed.error.flatten() });
  }

  try {
    const task = await moveTask(req.params.taskId, parsed.data.status, req.user!);
    if (!task) {
      return res.status(404).json({ message: "Tarea no encontrada o sin acceso" });
    }

    return res.json(task);
  } catch (error) {
    return res.status(400).json({ message: (error as Error).message });
  }
});

tasksRouter.post("/tasks/:taskId/timer/start", authorize("ADMIN", "PROJECT_MANAGER", "DEVELOPER"), async (req, res) => {
  try {
    const entry = await startTimer(req.params.taskId, req.user!);
    if (!entry) {
      return res.status(404).json({ message: "Tarea no encontrada o sin acceso" });
    }

    return res.status(201).json(entry);
  } catch (error) {
    return res.status(400).json({ message: (error as Error).message });
  }
});

tasksRouter.post("/tasks/:taskId/timer/pause", authorize("ADMIN", "PROJECT_MANAGER", "DEVELOPER"), async (req, res) => {
  try {
    const entry = await pauseTimer(req.params.taskId, req.user!);
    if (!entry) {
      return res.status(404).json({ message: "Tarea no encontrada o sin acceso" });
    }

    return res.json(entry);
  } catch (error) {
    return res.status(400).json({ message: (error as Error).message });
  }
});

tasksRouter.post("/tasks/:taskId/timer/stop", authorize("ADMIN", "PROJECT_MANAGER", "DEVELOPER"), async (req, res) => {
  try {
    const entry = await stopTimer(req.params.taskId, req.user!);
    if (!entry) {
      return res.status(404).json({ message: "Tarea no encontrada o sin acceso" });
    }

    return res.json(entry);
  } catch (error) {
    return res.status(400).json({ message: (error as Error).message });
  }
});

tasksRouter.get("/tasks/:taskId/time-entries", async (req, res) => {
  const entries = await listTimeEntries(req.params.taskId, req.user!);
  if (!entries) {
    return res.status(404).json({ message: "Tarea no encontrada o sin acceso" });
  }

  return res.json(entries);
});

tasksRouter.get("/tasks/:taskId/activity", async (req, res) => {
  const allowed = await canAccessTask(req.user!, req.params.taskId);
  if (!allowed) {
    return res.status(403).json({ message: "Sin acceso" });
  }

  const activity = await listTaskActivity(req.params.taskId);
  return res.json(activity);
});

tasksRouter.post("/tasks/:taskId/scope-approval", authorize("CLIENT"), async (req, res) => {
  const parsed = scopeDecisionSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ message: "Payload inválido", errors: parsed.error.flatten() });
  }

  const decision = await approveAdditionalScope(
    req.params.taskId,
    parsed.data.approve,
    parsed.data.comments,
    req.user!
  );

  if (!decision) {
    return res.status(404).json({ message: "Tarea no encontrada" });
  }

  if (decision === "FORBIDDEN") {
    return res.status(403).json({ message: "Sin acceso" });
  }

  if (decision === "INVALID_TYPE") {
    return res.status(400).json({ message: "Solo aplica para tareas adicionales" });
  }

  return res.json(decision);
});
