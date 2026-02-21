import { Prisma } from "@prisma/client";
import type { NotificationType } from "@prisma/client";
import { prisma } from "../../config/prisma.js";
import { emitToUsers } from "../../realtime/socket.js";

function toJsonValue(metadata?: Record<string, unknown>) {
  return metadata as Prisma.InputJsonValue | undefined;
}

export async function notifyUsers(
  userIds: string[],
  notification: {
    type: NotificationType;
    title: string;
    body: string;
    metadata?: Record<string, unknown>;
  }
) {
  const deduped = Array.from(new Set(userIds));
  if (!deduped.length) {
    return;
  }

  await prisma.notification.createMany({
    data: deduped.map((userId) => ({
      userId,
      type: notification.type,
      title: notification.title,
      body: notification.body,
      metadata: toJsonValue(notification.metadata)
    }))
  });

  emitToUsers(deduped, "notification:new", {
    ...notification,
    createdAt: new Date().toISOString()
  });
}

export async function notifyProjectMembers(
  projectId: string,
  notification: {
    type: NotificationType;
    title: string;
    body: string;
    metadata?: Record<string, unknown>;
  },
  excludeUserId?: string
) {
  const members = await prisma.projectMember.findMany({
    where: { projectId },
    select: { userId: true }
  });

  const userIds = members
    .map((member) => member.userId)
    .filter((userId) => userId !== excludeUserId);

  await notifyUsers(userIds, notification);
}
