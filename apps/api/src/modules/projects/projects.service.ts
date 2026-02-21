import type { Priority, ProjectStatus, UserRole } from "@prisma/client";
import { prisma } from "../../config/prisma.js";
import { invalidateByPrefix } from "../../infra/cache.js";
import { buildDiff } from "../../utils/diff.js";
import { canAccessProject } from "../../utils/tenant.js";
import { logActivity } from "../activity/activity.service.js";

type AuthUser = {
  id: string;
  role: UserRole;
  clientId: string | null;
};

async function invalidateMetricsCache() {
  await invalidateByPrefix("metrics:overview:");
}

export async function listProjects(user: AuthUser) {
  if (user.role === "ADMIN" || user.role === "PROJECT_MANAGER") {
    return prisma.project.findMany({
      include: {
        client: { select: { id: true, name: true } },
        _count: { select: { tasks: true } }
      },
      orderBy: { updatedAt: "desc" }
    });
  }

  if (user.role === "CLIENT") {
    return prisma.project.findMany({
      where: { clientId: user.clientId ?? undefined },
      include: {
        _count: { select: { tasks: true } }
      },
      orderBy: { updatedAt: "desc" }
    });
  }

  return prisma.project.findMany({
    where: {
      OR: [
        {
          members: {
            some: {
              userId: user.id
            }
          }
        },
        {
          tasks: {
            some: {
              assigneeId: user.id
            }
          }
        }
      ]
    },
    include: {
      _count: { select: { tasks: true } }
    },
    orderBy: { updatedAt: "desc" }
  });
}

export async function getProjectOrThrow(projectId: string, user: AuthUser) {
  const allowed = await canAccessProject(user, projectId);
  if (!allowed) {
    return null;
  }

  return prisma.project.findUnique({
    where: { id: projectId },
    include: {
      client: { select: { id: true, name: true } },
      members: {
        include: {
          user: {
            select: { id: true, fullName: true, role: true, email: true }
          }
        }
      },
      tasks: {
        select: {
          id: true,
          title: true,
          status: true,
          priority: true,
          estimatedHours: true,
          realTimeSeconds: true,
          dueDate: true,
          type: true,
          requiresApproval: true,
          approved: true
        },
        orderBy: { createdAt: "desc" }
      }
    }
  });
}

export async function createProject(
  payload: {
    clientId: string;
    name: string;
    description?: string;
    status?: ProjectStatus;
    startDate?: Date;
    endEstimated?: Date;
    priority?: Priority;
    responsibleIds?: string[];
  },
  createdById: string
) {
  const project = await prisma.project.create({
    data: {
      clientId: payload.clientId,
      name: payload.name,
      description: payload.description,
      status: payload.status,
      startDate: payload.startDate,
      endEstimated: payload.endEstimated,
      priority: payload.priority,
      createdById,
      members: payload.responsibleIds?.length
        ? {
            createMany: {
              data: payload.responsibleIds.map((userId) => ({
                userId,
                role: "DEVELOPER"
              }))
            }
          }
        : undefined
    },
    include: {
      members: true
    }
  });

  await logActivity({
    projectId: project.id,
    actorId: createdById,
    type: "CREATED",
    description: `Proyecto creado: ${project.name}`
  });

  await invalidateMetricsCache();

  return project;
}

export async function updateProject(
  projectId: string,
  payload: {
    name?: string;
    description?: string | null;
    status?: ProjectStatus;
    startDate?: Date | null;
    endEstimated?: Date | null;
    priority?: Priority;
  },
  actorId: string
) {
  const previous = await prisma.project.findUnique({ where: { id: projectId } });
  if (!previous) {
    return null;
  }

  const project = await prisma.project.update({
    where: { id: projectId },
    data: payload
  });

  const changes = buildDiff(
    previous as unknown as Record<string, unknown>,
    project as unknown as Record<string, unknown>,
    ["name", "description", "status", "startDate", "endEstimated", "priority"]
  );

  await logActivity({
    projectId,
    actorId,
    type: "UPDATED",
    description: `Proyecto actualizado: ${project.name}`,
    metadata: {
      changes
    }
  });

  await invalidateMetricsCache();

  return project;
}

export async function deleteProject(projectId: string, actorId: string) {
  const project = await prisma.project.findUnique({ where: { id: projectId } });
  if (!project) {
    return null;
  }

  await prisma.project.delete({ where: { id: projectId } });

  await logActivity({
    projectId,
    actorId,
    type: "UPDATED",
    description: `Proyecto eliminado: ${project.name}`
  });

  await invalidateMetricsCache();

  return project;
}

export async function getProjectKanban(projectId: string) {
  const tasks = await prisma.task.findMany({
    where: { projectId },
    include: {
      assignee: {
        select: { id: true, fullName: true, role: true }
      },
      taskLabels: {
        include: {
          label: true
        }
      },
      _count: {
        select: {
          evidences: true,
          comments: true
        }
      }
    },
    orderBy: [{ priority: "desc" }, { updatedAt: "desc" }]
  });

  const columns = [
    "BACKLOG",
    "TODO",
    "IN_PROGRESS",
    "IN_REVIEW",
    "READY_FOR_CLIENT",
    "DONE",
    "BLOCKED",
    "SCOPE_PENDING_APPROVAL"
  ].map((status) => ({
    status,
    items: tasks.filter((task) => task.status === status)
  }));

  return columns;
}

export async function listProjectTimeline(projectId: string) {
  return prisma.activityLog.findMany({
    where: { projectId },
    include: {
      actor: {
        select: { id: true, fullName: true, role: true }
      }
    },
    orderBy: { createdAt: "desc" },
    take: 200
  });
}
