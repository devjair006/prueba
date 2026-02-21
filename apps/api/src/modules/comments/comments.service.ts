import type { UserRole } from "@prisma/client";
import { prisma } from "../../config/prisma.js";
import { canAccessTask } from "../../utils/tenant.js";
import { logActivity } from "../activity/activity.service.js";
import { notifyProjectMembers } from "../notifications/notifications.service.js";

type AuthUser = {
  id: string;
  role: UserRole;
  clientId: string | null;
};

export async function listComments(taskId: string, user: AuthUser) {
  const allowed = await canAccessTask(user, taskId);
  if (!allowed) {
    return null;
  }

  return prisma.comment.findMany({
    where: {
      taskId,
      ...(user.role === "CLIENT" ? { isInternal: false } : {})
    },
    include: {
      author: {
        select: { id: true, fullName: true, role: true }
      }
    },
    orderBy: { createdAt: "asc" }
  });
}

export async function createComment(
  taskId: string,
  payload: {
    body: string;
    isInternal?: boolean;
    publicAuthorName?: string;
  },
  user: AuthUser
) {
  const task = await prisma.task.findUnique({ where: { id: taskId } });
  if (!task) {
    return null;
  }

  const allowed = await canAccessTask(user, taskId);
  if (!allowed) {
    return "FORBIDDEN" as const;
  }

  const isInternal = user.role === "CLIENT" ? false : Boolean(payload.isInternal);

  const comment = await prisma.comment.create({
    data: {
      taskId,
      authorId: user.id,
      publicAuthorName: user.role === "CLIENT" ? payload.publicAuthorName ?? undefined : undefined,
      body: payload.body,
      isInternal
    },
    include: {
      author: {
        select: { id: true, fullName: true, role: true }
      }
    }
  });

  await logActivity({
    projectId: task.projectId,
    taskId,
    actorId: user.id,
    type: "COMMENTED",
    description: "Nuevo comentario en tarea",
    metadata: { isInternal }
  });

  await notifyProjectMembers(
    task.projectId,
    {
      type: "NEW_COMMENT",
      title: "Nuevo comentario",
      body: `Nueva actualización en la tarea \"${task.title}\".`,
      metadata: { taskId, commentId: comment.id }
    },
    user.id
  );

  return comment;
}
