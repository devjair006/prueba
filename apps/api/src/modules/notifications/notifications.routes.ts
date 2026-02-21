import { Router } from "express";
import { prisma } from "../../config/prisma.js";
import { authenticate } from "../../middleware/auth.js";

export const notificationsRouter = Router();

notificationsRouter.use(authenticate);

notificationsRouter.get("/notifications", async (req, res) => {
  const notifications = await prisma.notification.findMany({
    where: {
      userId: req.user!.id
    },
    orderBy: { createdAt: "desc" },
    take: 100
  });

  return res.json(notifications);
});

notificationsRouter.patch("/notifications/:notificationId/read", async (req, res) => {
  const notification = await prisma.notification.findFirst({
    where: {
      id: req.params.notificationId,
      userId: req.user!.id
    }
  });

  if (!notification) {
    return res.status(404).json({ message: "Notificación no encontrada" });
  }

  const updated = await prisma.notification.update({
    where: { id: req.params.notificationId },
    data: {
      isRead: true,
      readAt: new Date()
    }
  });

  return res.json(updated);
});

notificationsRouter.patch("/notifications/read-all", async (req, res) => {
  const result = await prisma.notification.updateMany({
    where: {
      userId: req.user!.id,
      isRead: false
    },
    data: {
      isRead: true,
      readAt: new Date()
    }
  });

  return res.json({
    updated: result.count
  });
});
