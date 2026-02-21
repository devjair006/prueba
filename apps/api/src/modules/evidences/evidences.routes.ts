import { Router } from "express";
import { z } from "zod";
import { authenticate } from "../../middleware/auth.js";
import { authorize } from "../../middleware/rbac.js";
import { createEvidence, listTaskEvidences } from "./evidences.service.js";

const evidenceSchema = z.object({
  imageUrl: z.string().url(),
  description: z.string().min(5)
});

export const evidencesRouter = Router();

evidencesRouter.use(authenticate);

evidencesRouter.get("/tasks/:taskId/evidences", async (req, res) => {
  const evidences = await listTaskEvidences(req.params.taskId, req.user!);
  if (!evidences) {
    return res.status(404).json({ message: "Tarea no encontrada o sin acceso" });
  }

  return res.json(evidences);
});

evidencesRouter.post("/tasks/:taskId/evidences", authorize("ADMIN", "PROJECT_MANAGER", "DEVELOPER"), async (req, res) => {
  const parsed = evidenceSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ message: "Payload inválido", errors: parsed.error.flatten() });
  }

  const evidence = await createEvidence(req.params.taskId, parsed.data, req.user!);
  if (!evidence) {
    return res.status(404).json({ message: "Tarea no encontrada o sin acceso" });
  }

  return res.status(201).json(evidence);
});
