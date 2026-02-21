import { Router } from "express";
import { authenticate } from "../../middleware/auth.js";
import { generateTaskMessage, listTaskMessageDrafts } from "./messages.service.js";

export const messagesRouter = Router();

messagesRouter.use(authenticate);

messagesRouter.post("/tasks/:taskId/generate-message", async (req, res) => {
  const draft = await generateTaskMessage(req.params.taskId, req.user!);
  if (!draft) {
    return res.status(404).json({ message: "Tarea no encontrada o sin acceso" });
  }

  return res.json(draft);
});

messagesRouter.get("/tasks/:taskId/messages", async (req, res) => {
  const drafts = await listTaskMessageDrafts(req.params.taskId, req.user!);
  if (!drafts) {
    return res.status(404).json({ message: "Tarea no encontrada o sin acceso" });
  }

  return res.json(drafts);
});
