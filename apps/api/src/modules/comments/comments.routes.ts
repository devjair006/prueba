import { Router } from "express";
import { z } from "zod";
import { authenticate } from "../../middleware/auth.js";
import { createComment, listComments } from "./comments.service.js";

const commentSchema = z.object({
  body: z.string().min(1).max(5000),
  isInternal: z.boolean().optional(),
  publicAuthorName: z.string().max(160).optional()
});

export const commentsRouter = Router();

commentsRouter.use(authenticate);

commentsRouter.get("/tasks/:taskId/comments", async (req, res) => {
  const comments = await listComments(req.params.taskId, req.user!);
  if (!comments) {
    return res.status(404).json({ message: "Tarea no encontrada o sin acceso" });
  }

  return res.json(comments);
});

commentsRouter.post("/tasks/:taskId/comments", async (req, res) => {
  const parsed = commentSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ message: "Payload inválido", errors: parsed.error.flatten() });
  }

  const comment = await createComment(req.params.taskId, parsed.data, req.user!);

  if (!comment) {
    return res.status(404).json({ message: "Tarea no encontrada" });
  }

  if (comment === "FORBIDDEN") {
    return res.status(403).json({ message: "Sin acceso" });
  }

  return res.status(201).json(comment);
});
