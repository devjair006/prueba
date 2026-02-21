import type { UserRole } from "@prisma/client";
import { prisma } from "../../config/prisma.js";
import { canAccessTask } from "../../utils/tenant.js";
import { logActivity } from "../activity/activity.service.js";
import { getOptimizedLocalImageUrl } from "../uploads/image-optimization.util.js";

type AuthUser = {
  id: string;
  role: UserRole;
  clientId: string | null;
};

export async function listTaskEvidences(taskId: string, user: AuthUser) {
  const allowed = await canAccessTask(user, taskId);
  if (!allowed) {
    return null;
  }

  return prisma.evidence.findMany({
    where: { taskId },
    include: {
      createdBy: {
        select: { id: true, fullName: true, role: true }
      }
    },
    orderBy: { createdAt: "desc" }
  });
}

export async function createEvidence(
  taskId: string,
  payload: {
    imageUrl: string;
    description: string;
  },
  user: AuthUser
) {
  const allowed = await canAccessTask(user, taskId);
  if (!allowed) {
    return null;
  }

  const task = await prisma.task.findUnique({
    where: { id: taskId },
    select: { projectId: true }
  });

  if (!task) {
    return null;
  }

  const evidence = await prisma.evidence.create({
    data: {
      taskId,
      imageUrl: getOptimizedLocalImageUrl(payload.imageUrl),
      description: payload.description,
      createdById: user.id
    }
  });

  await logActivity({
    projectId: task.projectId,
    taskId,
    actorId: user.id,
    type: "EVIDENCE_UPLOADED",
    description: "Se cargó una evidencia",
    metadata: {
      imageUrl: payload.imageUrl
    }
  });

  return evidence;
}
