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

export async function listApprovals(taskId: string, user: AuthUser) {
  const allowed = await canAccessTask(user, taskId);
  if (!allowed) {
    return null;
  }

  return prisma.approval.findMany({
    where: { taskId },
    include: {
      decidedBy: {
        select: { id: true, fullName: true, role: true }
      }
    },
    orderBy: { createdAt: "desc" }
  });
}

export async function decideTaskApproval(
  taskId: string,
  payload: {
    approve: boolean;
    comments?: string;
    signatureName: string;
  },
  user: AuthUser,
  ipAddress?: string
) {
  const task = await prisma.task.findUnique({
    where: { id: taskId },
    include: {
      project: {
        select: { clientId: true }
      }
    }
  });

  if (!task) {
    return null;
  }

  const allowed = await canAccessTask(user, taskId);
  if (!allowed) {
    return "FORBIDDEN" as const;
  }

  if (user.role === "CLIENT" && user.clientId !== task.project.clientId) {
    return "FORBIDDEN" as const;
  }

  const status = payload.approve ? "APPROVED" : "REJECTED";

  const [approval, updated] = await prisma.$transaction([
    prisma.approval.create({
      data: {
        taskId,
        status,
        comments: payload.comments,
        signatureName: payload.signatureName,
        ipAddress,
        decidedById: user.id
      }
    }),
    prisma.task.update({
      where: { id: taskId },
      data: {
        approved: payload.approve,
        status: payload.approve ? "DONE" : "IN_REVIEW",
        clientApprovalTimestamp: payload.approve ? new Date() : null,
        clientSignatureName: payload.approve ? payload.signatureName : null
      }
    })
  ]);

  await logActivity({
    projectId: task.projectId,
    taskId,
    actorId: user.id,
    type: "APPROVAL_DECISION",
    description: payload.approve ? "Tarea aprobada" : "Tarea rechazada",
    metadata: {
      comments: payload.comments,
      signatureName: payload.signatureName,
      ipAddress
    }
  });

  await notifyProjectMembers(task.projectId, {
    type: "CLIENT_APPROVAL",
    title: payload.approve ? "Aprobación registrada" : "Rechazo registrado",
    body: `La tarea \"${task.title}\" fue ${payload.approve ? "aprobada" : "rechazada"}.`,
    metadata: { taskId, approvalId: approval.id }
  });

  return updated;
}
