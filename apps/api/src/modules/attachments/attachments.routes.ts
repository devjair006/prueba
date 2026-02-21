import { Router } from "express";
import { z } from "zod";
import { prisma } from "../../config/prisma.js";
import { authenticate } from "../../middleware/auth.js";
import { authorize } from "../../middleware/rbac.js";
import { canAccessTask } from "../../utils/tenant.js";

const attachmentSchema = z.object({
  fileName: z.string().min(1),
  fileUrl: z.string().url(),
  sizeBytes: z.number().int().nonnegative().optional()
});

export const attachmentsRouter = Router();

attachmentsRouter.use(authenticate);

attachmentsRouter.get("/tasks/:taskId/attachments", async (req, res) => {
  const allowed = await canAccessTask(req.user!, req.params.taskId);
  if (!allowed) {
    return res.status(403).json({ message: "Sin acceso" });
  }

  const attachments = await prisma.attachment.findMany({
    where: { taskId: req.params.taskId },
    orderBy: { createdAt: "desc" }
  });

  return res.json(attachments);
});

attachmentsRouter.post("/tasks/:taskId/attachments", authorize("ADMIN", "PROJECT_MANAGER", "DEVELOPER"), async (req, res) => {
  const allowed = await canAccessTask(req.user!, req.params.taskId);
  if (!allowed) {
    return res.status(403).json({ message: "Sin acceso" });
  }

  const parsed = attachmentSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ message: "Payload inválido", errors: parsed.error.flatten() });
  }

  const attachment = await prisma.attachment.create({
    data: {
      taskId: req.params.taskId,
      fileName: parsed.data.fileName,
      fileUrl: parsed.data.fileUrl,
      sizeBytes: parsed.data.sizeBytes,
      uploadedById: req.user!.id
    }
  });

  return res.status(201).json(attachment);
});

attachmentsRouter.delete("/attachments/:attachmentId", authorize("ADMIN", "PROJECT_MANAGER", "DEVELOPER"), async (req, res) => {
  const attachment = await prisma.attachment.findUnique({
    where: { id: req.params.attachmentId }
  });

  if (!attachment) {
    return res.status(404).json({ message: "Adjunto no encontrado" });
  }

  const allowed = await canAccessTask(req.user!, attachment.taskId);
  if (!allowed) {
    return res.status(403).json({ message: "Sin acceso" });
  }

  await prisma.attachment.delete({ where: { id: attachment.id } });

  return res.json({ message: "Adjunto eliminado" });
});
