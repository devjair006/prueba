import type { UserRole } from "@prisma/client";
import { prisma } from "../config/prisma.js";

export async function canAccessProject(
  user: { id: string; role: UserRole; clientId: string | null },
  projectId: string
) {
  if (user.role === "ADMIN" || user.role === "PROJECT_MANAGER") {
    return true;
  }

  const project = await prisma.project.findUnique({
    where: { id: projectId },
    select: { clientId: true }
  });

  if (!project) {
    return false;
  }

  if (user.role === "CLIENT") {
    return project.clientId === user.clientId;
  }

  const membership = await prisma.projectMember.findUnique({
    where: {
      projectId_userId: {
        projectId,
        userId: user.id
      }
    }
  });

  return Boolean(membership);
}

export async function canAccessTask(
  user: { id: string; role: UserRole; clientId: string | null },
  taskId: string
) {
  const task = await prisma.task.findUnique({
    where: { id: taskId },
    select: { projectId: true, assigneeId: true, project: { select: { clientId: true } } }
  });

  if (!task) {
    return false;
  }

  if (user.role === "ADMIN" || user.role === "PROJECT_MANAGER") {
    return true;
  }

  if (user.role === "CLIENT") {
    return task.project.clientId === user.clientId;
  }

  if (task.assigneeId === user.id) {
    return true;
  }

  const membership = await prisma.projectMember.findUnique({
    where: {
      projectId_userId: {
        projectId: task.projectId,
        userId: user.id
      }
    }
  });

  return Boolean(membership);
}
