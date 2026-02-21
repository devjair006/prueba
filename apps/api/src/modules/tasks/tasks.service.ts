import type { Priority, TaskStatus, TaskType, UserRole } from "@prisma/client";
import { prisma } from "../../config/prisma.js";
import { invalidateByPrefix } from "../../infra/cache.js";
import { buildDiff } from "../../utils/diff.js";
import { secondsBetween } from "../../utils/time.js";
import { generateSecureToken } from "../../utils/tokens.js";
import { canAccessProject, canAccessTask } from "../../utils/tenant.js";
import { logActivity } from "../activity/activity.service.js";
import { notifyProjectMembers } from "../notifications/notifications.service.js";
import { runTaskStatusRules } from "../rules/rules.engine.js";

const MIN_EVIDENCES_REQUIRED = 2;

type AuthUser = {
  id: string;
  role: UserRole;
  clientId: string | null;
};

async function invalidateMetricsCache() {
  await invalidateByPrefix("metrics:overview:");
}

export async function listTasksByProject(projectId: string, user: AuthUser) {
  const allowed = await canAccessProject(user, projectId);
  if (!allowed) {
    return null;
  }

  return prisma.task.findMany({
    where: { projectId },
    include: {
      assignee: {
        select: { id: true, fullName: true, role: true }
      },
      _count: {
        select: {
          evidences: true,
          comments: true,
          approvals: true
        }
      },
      taskLabels: {
        include: { label: true }
      }
    },
    orderBy: [{ priority: "desc" }, { updatedAt: "desc" }]
  });
}

export async function getTaskById(taskId: string, user: AuthUser) {
  const allowed = await canAccessTask(user, taskId);
  if (!allowed) {
    return null;
  }

  return prisma.task.findUnique({
    where: { id: taskId },
    include: {
      project: {
        select: {
          id: true,
          name: true,
          clientId: true,
          client: { select: { id: true, name: true } }
        }
      },
      assignee: { select: { id: true, fullName: true, email: true, role: true } },
      createdBy: { select: { id: true, fullName: true, email: true } },
      evidences: { orderBy: { createdAt: "desc" } },
      approvals: { orderBy: { createdAt: "desc" } },
      comments: {
        orderBy: { createdAt: "asc" },
        include: {
          author: {
            select: { id: true, fullName: true, role: true }
          }
        }
      },
      attachments: true,
      taskLabels: {
        include: { label: true }
      },
      timeEntries: {
        include: {
          user: { select: { id: true, fullName: true } }
        },
        orderBy: { startedAt: "desc" }
      }
    }
  });
}

export async function createTask(
  projectId: string,
  payload: {
    title: string;
    description?: string;
    status?: TaskStatus;
    priority?: Priority;
    estimatedHours?: number;
    assigneeId?: string;
    startDate?: Date;
    endDate?: Date;
    dueDate?: Date;
    type?: TaskType;
    requiresApproval?: boolean;
    outOfScopeReason?: string;
  },
  user: AuthUser
) {
  const allowed = await canAccessProject(user, projectId);
  if (!allowed) {
    return null;
  }

  const type = payload.type ?? "NORMAL";
  const isAdditional = type === "ADDITIONAL";

  const task = await prisma.task.create({
    data: {
      projectId,
      title: payload.title,
      description: payload.description,
      status: isAdditional ? "SCOPE_PENDING_APPROVAL" : payload.status,
      priority: payload.priority,
      estimatedHours: payload.estimatedHours,
      assigneeId: payload.assigneeId,
      startDate: payload.startDate,
      endDate: payload.endDate,
      dueDate: payload.dueDate,
      type,
      requiresApproval: isAdditional ? true : Boolean(payload.requiresApproval),
      outOfScopeReason: payload.outOfScopeReason,
      createdById: user.id,
      linkPublicToken: generateSecureToken(18)
    }
  });

  await logActivity({
    projectId,
    taskId: task.id,
    actorId: user.id,
    type: "CREATED",
    description: `Tarea creada: ${task.title}`,
    metadata: {
      type: task.type,
      status: task.status
    }
  });

  if (task.assigneeId) {
    await notifyProjectMembers(
      projectId,
      {
        type: "TASK_ASSIGNED",
        title: "Nueva tarea asignada",
        body: `La tarea \"${task.title}\" fue asignada.`,
        metadata: { taskId: task.id }
      },
      undefined
    );
  }

  await invalidateMetricsCache();

  return task;
}

async function validateTaskCompletion(taskId: string, nextStatus?: TaskStatus) {
  if (!nextStatus) {
    return;
  }

  if (nextStatus !== "READY_FOR_CLIENT" && nextStatus !== "DONE") {
    return;
  }

  const [task, evidenceCount] = await Promise.all([
    prisma.task.findUnique({
      where: { id: taskId },
      select: { requiresApproval: true, approved: true }
    }),
    prisma.evidence.count({ where: { taskId } })
  ]);

  if (!task) {
    throw new Error("Tarea no encontrada");
  }

  if (evidenceCount < MIN_EVIDENCES_REQUIRED) {
    throw new Error(
      `Se requieren al menos ${MIN_EVIDENCES_REQUIRED} evidencias antes de marcar esta tarea como lista o completada`
    );
  }

  if (nextStatus === "DONE" && task.requiresApproval && !task.approved) {
    throw new Error("La tarea requiere aprobación del cliente antes de marcarla como DONE");
  }
}

export async function updateTask(
  taskId: string,
  payload: {
    title?: string;
    description?: string | null;
    status?: TaskStatus;
    priority?: Priority;
    estimatedHours?: number | null;
    assigneeId?: string | null;
    startDate?: Date | null;
    endDate?: Date | null;
    dueDate?: Date | null;
    requiresApproval?: boolean;
    outOfScopeReason?: string | null;
  },
  user: AuthUser
) {
  const allowed = await canAccessTask(user, taskId);
  if (!allowed) {
    return null;
  }

  await validateTaskCompletion(taskId, payload.status);

  const currentTask = await prisma.task.findUnique({ where: { id: taskId } });
  if (!currentTask) {
    return null;
  }

  const updated = await prisma.task.update({
    where: { id: taskId },
    data: payload,
    include: {
      project: { select: { id: true } }
    }
  });

  const activityType = payload.status && payload.status !== currentTask.status ? "STATUS_CHANGED" : "UPDATED";
  const changes = buildDiff(
    currentTask as unknown as Record<string, unknown>,
    updated as unknown as Record<string, unknown>,
    [
      "title",
      "description",
      "status",
      "priority",
      "estimatedHours",
      "assigneeId",
      "startDate",
      "endDate",
      "dueDate",
      "requiresApproval",
      "outOfScopeReason",
      "approved",
      "clientApprovalTimestamp",
      "clientSignatureName",
      "realTimeSeconds"
    ]
  );

  await logActivity({
    projectId: updated.projectId,
    taskId,
    actorId: user.id,
    type: activityType,
    description:
      activityType === "STATUS_CHANGED"
        ? `Estado cambiado: ${currentTask.status} → ${updated.status}`
        : `Tarea actualizada: ${updated.title}`,
    metadata: {
      previousStatus: currentTask.status,
      nextStatus: updated.status,
      changes
    }
  });

  if (activityType === "STATUS_CHANGED") {
    const project = await prisma.project.findUnique({
      where: { id: updated.projectId },
      select: {
        id: true,
        name: true,
        clientId: true
      }
    });

    if (project) {
      await runTaskStatusRules({
        actorId: user.id,
        projectId: project.id,
        projectName: project.name,
        taskId: updated.id,
        taskTitle: updated.title,
        previousStatus: currentTask.status,
        nextStatus: updated.status,
        requiresApproval: updated.requiresApproval,
        clientId: project.clientId
      });
    }
  }

  if (updated.status === "READY_FOR_CLIENT") {
    await notifyProjectMembers(
      updated.projectId,
      {
        type: "TASK_COMPLETED",
        title: "Tarea lista para cliente",
        body: `La tarea \"${updated.title}\" está lista para revisión del cliente.`,
        metadata: { taskId: updated.id }
      },
      user.id
    );
  }

  await invalidateMetricsCache();

  return updated;
}

export async function moveTask(taskId: string, status: TaskStatus, user: AuthUser) {
  return updateTask(taskId, { status }, user);
}

async function recomputeTaskRealTime(taskId: string) {
  const aggregate = await prisma.timeEntry.aggregate({
    where: { taskId },
    _sum: { durationSeconds: true }
  });

  const total = aggregate._sum.durationSeconds ?? 0;

  await prisma.task.update({
    where: { id: taskId },
    data: { realTimeSeconds: total }
  });

  return total;
}

export async function startTimer(taskId: string, user: AuthUser) {
  const allowed = await canAccessTask(user, taskId);
  if (!allowed) {
    return null;
  }

  const task = await prisma.task.findUnique({ where: { id: taskId } });
  if (!task) {
    return null;
  }

  const runningEntry = await prisma.timeEntry.findFirst({
    where: {
      taskId,
      userId: user.id,
      endedAt: null
    }
  });

  if (runningEntry) {
    throw new Error("Ya existe un timer en ejecución para esta tarea");
  }

  const entry = await prisma.timeEntry.create({
    data: {
      taskId,
      userId: user.id,
      startedAt: new Date()
    }
  });

  if (task.status === "TODO" || task.status === "BACKLOG") {
    await prisma.task.update({
      where: { id: taskId },
      data: { status: "IN_PROGRESS", startDate: task.startDate ?? new Date() }
    });
  }

  await logActivity({
    projectId: task.projectId,
    taskId,
    actorId: user.id,
    type: "TIMER_STARTED",
    description: "Timer iniciado"
  });

  await invalidateMetricsCache();

  return entry;
}

async function closeRunningTimer(taskId: string, user: AuthUser, activityType: "TIMER_PAUSED" | "TIMER_STOPPED") {
  const runningEntry = await prisma.timeEntry.findFirst({
    where: {
      taskId,
      userId: user.id,
      endedAt: null
    },
    orderBy: { startedAt: "desc" }
  });

  if (!runningEntry) {
    throw new Error("No hay timer activo para esta tarea");
  }

  const now = new Date();
  const duration = secondsBetween(runningEntry.startedAt, now);

  const updated = await prisma.timeEntry.update({
    where: { id: runningEntry.id },
    data: {
      endedAt: now,
      durationSeconds: duration
    }
  });

  const task = await prisma.task.findUnique({ where: { id: taskId } });
  if (task) {
    await recomputeTaskRealTime(taskId);
    await logActivity({
      projectId: task.projectId,
      taskId,
      actorId: user.id,
      type: activityType,
      description: activityType === "TIMER_PAUSED" ? "Timer pausado" : "Timer detenido",
      metadata: { durationSeconds: duration }
    });
  }

  await invalidateMetricsCache();

  return updated;
}

export async function pauseTimer(taskId: string, user: AuthUser) {
  const allowed = await canAccessTask(user, taskId);
  if (!allowed) {
    return null;
  }

  return closeRunningTimer(taskId, user, "TIMER_PAUSED");
}

export async function stopTimer(taskId: string, user: AuthUser) {
  const allowed = await canAccessTask(user, taskId);
  if (!allowed) {
    return null;
  }

  return closeRunningTimer(taskId, user, "TIMER_STOPPED");
}

export async function listTimeEntries(taskId: string, user: AuthUser) {
  const allowed = await canAccessTask(user, taskId);
  if (!allowed) {
    return null;
  }

  return prisma.timeEntry.findMany({
    where: { taskId },
    include: {
      user: {
        select: {
          id: true,
          fullName: true,
          role: true
        }
      }
    },
    orderBy: { startedAt: "desc" }
  });
}

export async function approveAdditionalScope(taskId: string, approve: boolean, comments: string | undefined, user: AuthUser) {
  const task = await prisma.task.findUnique({
    where: { id: taskId },
    include: {
      project: { select: { clientId: true } }
    }
  });

  if (!task) {
    return null;
  }

  if (user.role !== "CLIENT" || task.project.clientId !== user.clientId) {
    return "FORBIDDEN" as const;
  }

  if (task.type !== "ADDITIONAL") {
    return "INVALID_TYPE" as const;
  }

  const approval = await prisma.approval.create({
    data: {
      taskId,
      status: approve ? "APPROVED" : "REJECTED",
      comments,
      signatureName: user.id,
      decidedById: user.id,
      isPublicFlow: false
    }
  });

  const updated = await prisma.task.update({
    where: { id: taskId },
    data: {
      status: approve ? "TODO" : "BLOCKED",
      approved: approve,
      clientApprovalTimestamp: approve ? new Date() : null,
      clientSignatureName: approve ? "Aprobado por cliente" : null
    }
  });

  await logActivity({
    projectId: task.projectId,
    taskId,
    actorId: user.id,
    type: "APPROVAL_DECISION",
    description: approve ? "Cambio de alcance aprobado por cliente" : "Cambio de alcance rechazado",
    metadata: { comments }
  });

  await notifyProjectMembers(
    task.projectId,
    {
      type: "SCOPE_CHANGE",
      title: approve ? "Tarea adicional aprobada" : "Tarea adicional rechazada",
      body: `El cliente ${approve ? "aprobó" : "rechazó"} la tarea adicional \"${task.title}\".`,
      metadata: { taskId, approvalId: approval.id }
    },
    undefined
  );

  await invalidateMetricsCache();

  return updated;
}
