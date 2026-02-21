import type { UserRole } from "@prisma/client";
import { prisma } from "../../config/prisma.js";
import { canAccessProject, canAccessTask } from "../../utils/tenant.js";
import { generateSecureToken } from "../../utils/tokens.js";
import { logActivity } from "../activity/activity.service.js";
import { notifyProjectMembers } from "../notifications/notifications.service.js";

type AuthUser = {
  id: string;
  role: UserRole;
  clientId: string | null;
};

function isLinkActive(expiresAt: Date | null, revokedAt: Date | null) {
  if (revokedAt) {
    return false;
  }

  if (expiresAt && expiresAt.getTime() < Date.now()) {
    return false;
  }

  return true;
}

export async function createTaskShareLink(taskId: string, user: AuthUser, expiresAt?: Date) {
  const allowed = await canAccessTask(user, taskId);
  if (!allowed) {
    return null;
  }

  const task = await prisma.task.findUnique({ where: { id: taskId } });
  if (!task) {
    return null;
  }

  const token = generateSecureToken(18);

  await prisma.$transaction([
    prisma.task.update({
      where: { id: taskId },
      data: { linkPublicToken: token }
    }),
    prisma.publicLink.upsert({
      where: {
        token: task.linkPublicToken ?? "__invalid__"
      },
      update: {
        token,
        revokedAt: null,
        expiresAt: expiresAt ?? null,
        createdById: user.id
      },
      create: {
        token,
        targetType: "TASK",
        taskId,
        expiresAt: expiresAt ?? null,
        createdById: user.id
      }
    })
  ]);

  await logActivity({
    projectId: task.projectId,
    taskId,
    actorId: user.id,
    type: "APPROVAL_SENT",
    description: "Se generó un link público para la tarea"
  });

  return token;
}

export async function createProjectShareLink(projectId: string, user: AuthUser, expiresAt?: Date) {
  const allowed = await canAccessProject(user, projectId);
  if (!allowed) {
    return null;
  }

  const project = await prisma.project.findUnique({ where: { id: projectId } });
  if (!project) {
    return null;
  }

  const token = generateSecureToken(18);

  await prisma.publicLink.create({
    data: {
      token,
      targetType: "PROJECT",
      projectId,
      expiresAt: expiresAt ?? null,
      createdById: user.id
    }
  });

  await logActivity({
    projectId,
    actorId: user.id,
    type: "UPDATED",
    description: "Se generó un link público para el proyecto"
  });

  return token;
}

export async function getPublicTaskByToken(token: string) {
  const [taskByDirectToken, link] = await Promise.all([
    prisma.task.findUnique({
      where: { linkPublicToken: token },
      include: {
        project: {
          select: { id: true, name: true }
        },
        evidences: {
          orderBy: { createdAt: "desc" }
        },
        approvals: {
          orderBy: { createdAt: "desc" }
        },
        comments: {
          where: { isInternal: false },
          orderBy: { createdAt: "asc" }
        }
      }
    }),
    prisma.publicLink.findUnique({
      where: { token },
      include: {
        task: {
          include: {
            project: {
              select: { id: true, name: true }
            },
            evidences: {
              orderBy: { createdAt: "desc" }
            },
            approvals: {
              orderBy: { createdAt: "desc" }
            },
            comments: {
              where: { isInternal: false },
              orderBy: { createdAt: "asc" }
            }
          }
        }
      }
    })
  ]);

  if (taskByDirectToken) {
    return taskByDirectToken;
  }

  if (!link || link.targetType !== "TASK" || !link.task) {
    return null;
  }

  if (!isLinkActive(link.expiresAt, link.revokedAt)) {
    return null;
  }

  return link.task;
}

export async function getPublicProjectByToken(token: string) {
  const link = await prisma.publicLink.findUnique({
    where: { token },
    include: {
      project: {
        include: {
          client: {
            select: { id: true, name: true }
          },
          tasks: {
            select: {
              id: true,
              title: true,
              description: true,
              status: true,
              priority: true,
              estimatedHours: true,
              realTimeSeconds: true,
              dueDate: true,
              approved: true,
              requiresApproval: true,
              type: true,
              linkPublicToken: true
            },
            orderBy: { updatedAt: "desc" }
          }
        }
      }
    }
  });

  if (!link || link.targetType !== "PROJECT" || !link.project) {
    return null;
  }

  if (!isLinkActive(link.expiresAt, link.revokedAt)) {
    return null;
  }

  return link.project;
}

export async function publicApproveTaskByToken(
  token: string,
  payload: {
    approve: boolean;
    comments?: string;
    signatureName: string;
    ipAddress?: string;
  }
) {
  const task = await getPublicTaskByToken(token);
  if (!task) {
    return null;
  }

  const status = payload.approve ? "APPROVED" : "REJECTED";

  const [approval, updatedTask] = await prisma.$transaction([
    prisma.approval.create({
      data: {
        taskId: task.id,
        status,
        comments: payload.comments,
        signatureName: payload.signatureName,
        ipAddress: payload.ipAddress,
        isPublicFlow: true
      }
    }),
    prisma.task.update({
      where: { id: task.id },
      data: {
        approved: payload.approve,
        status: payload.approve ? "DONE" : "IN_REVIEW",
        clientApprovalTimestamp: payload.approve ? new Date() : null,
        clientSignatureName: payload.approve ? payload.signatureName : null
      }
    })
  ]);

  if (payload.comments) {
    await prisma.comment.create({
      data: {
        taskId: task.id,
        body: payload.comments,
        publicAuthorName: payload.signatureName,
        isInternal: false
      }
    });
  }

  await logActivity({
    projectId: task.projectId,
    taskId: task.id,
    type: "APPROVAL_DECISION",
    description: payload.approve ? "Tarea aprobada por cliente (link público)" : "Tarea rechazada por cliente (link público)",
    metadata: {
      signatureName: payload.signatureName,
      ipAddress: payload.ipAddress,
      comments: payload.comments
    }
  });

  await notifyProjectMembers(task.projectId, {
    type: "CLIENT_APPROVAL",
    title: payload.approve ? "Tarea aprobada" : "Tarea rechazada",
    body: `La tarea \"${task.title}\" fue ${payload.approve ? "aprobada" : "rechazada"} por el cliente.`,
    metadata: { taskId: task.id, approvalId: approval.id }
  });

  return updatedTask;
}
