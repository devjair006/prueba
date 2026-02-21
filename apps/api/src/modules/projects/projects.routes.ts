import { Router } from "express";
import { z } from "zod";
import { authenticate } from "../../middleware/auth.js";
import { authorize } from "../../middleware/rbac.js";
import { canAccessProject } from "../../utils/tenant.js";
import {
  createProject,
  deleteProject,
  getProjectKanban,
  getProjectOrThrow,
  listProjectTimeline,
  listProjects,
  updateProject
} from "./projects.service.js";

const createProjectSchema = z.object({
  clientId: z.string().uuid(),
  name: z.string().min(3),
  description: z.string().optional(),
  status: z
    .enum(["PLANNING", "ACTIVE", "ON_HOLD", "COMPLETED", "CANCELLED"])
    .optional(),
  startDate: z.coerce.date().optional(),
  endEstimated: z.coerce.date().optional(),
  priority: z.enum(["LOW", "MEDIUM", "HIGH", "URGENT"]).optional(),
  responsibleIds: z.array(z.string().uuid()).optional()
});

const updateProjectSchema = createProjectSchema.partial().omit({ clientId: true, responsibleIds: true });

export const projectsRouter = Router();

projectsRouter.use(authenticate);

projectsRouter.get("/", async (req, res) => {
  const projects = await listProjects(req.user!);
  return res.json(projects);
});

projectsRouter.post("/", authorize("ADMIN", "PROJECT_MANAGER"), async (req, res) => {
  const parsed = createProjectSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ message: "Payload inválido", errors: parsed.error.flatten() });
  }

  const project = await createProject(parsed.data, req.user!.id);
  return res.status(201).json(project);
});

projectsRouter.get("/:projectId", async (req, res) => {
  const project = await getProjectOrThrow(req.params.projectId, req.user!);
  if (!project) {
    return res.status(404).json({ message: "Proyecto no encontrado o sin acceso" });
  }

  return res.json(project);
});

projectsRouter.patch("/:projectId", authorize("ADMIN", "PROJECT_MANAGER"), async (req, res) => {
  const parsed = updateProjectSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ message: "Payload inválido", errors: parsed.error.flatten() });
  }

  const allowed = await canAccessProject(req.user!, req.params.projectId);
  if (!allowed) {
    return res.status(403).json({ message: "Sin acceso al proyecto" });
  }

  const project = await updateProject(req.params.projectId, parsed.data, req.user!.id);
  if (!project) {
    return res.status(404).json({ message: "Proyecto no encontrado" });
  }
  return res.json(project);
});

projectsRouter.delete("/:projectId", authorize("ADMIN", "PROJECT_MANAGER"), async (req, res) => {
  const allowed = await canAccessProject(req.user!, req.params.projectId);
  if (!allowed) {
    return res.status(403).json({ message: "Sin acceso al proyecto" });
  }

  const project = await deleteProject(req.params.projectId, req.user!.id);
  if (!project) {
    return res.status(404).json({ message: "Proyecto no encontrado" });
  }

  return res.json({ message: "Proyecto eliminado" });
});

projectsRouter.get("/:projectId/kanban", async (req, res) => {
  const allowed = await canAccessProject(req.user!, req.params.projectId);
  if (!allowed) {
    return res.status(403).json({ message: "Sin acceso al proyecto" });
  }

  const kanban = await getProjectKanban(req.params.projectId);
  return res.json(kanban);
});

projectsRouter.get("/:projectId/timeline", async (req, res) => {
  const allowed = await canAccessProject(req.user!, req.params.projectId);
  if (!allowed) {
    return res.status(403).json({ message: "Sin acceso al proyecto" });
  }

  const timeline = await listProjectTimeline(req.params.projectId);
  return res.json(timeline);
});
