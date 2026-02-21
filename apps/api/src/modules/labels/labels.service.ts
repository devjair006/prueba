import type { UserRole } from "@prisma/client";
import { prisma } from "../../config/prisma.js";
import { canAccessProject, canAccessTask } from "../../utils/tenant.js";

type AuthUser = {
  id: string;
  role: UserRole;
  clientId: string | null;
};

export async function listLabels(projectId: string, user: AuthUser) {
  const project = await prisma.project.findUnique({
    where: { id: projectId },
    select: { clientId: true }
  });

  if (!project) {
    return null;
  }

  const allowed = await canAccessProject(user, projectId);
  if (!allowed) {
    return "FORBIDDEN" as const;
  }

  return prisma.label.findMany({
    where: {
      OR: [{ clientId: project.clientId }, { clientId: null }]
    },
    orderBy: { name: "asc" }
  });
}

export async function createLabel(projectId: string, payload: { name: string; color?: string }, user: AuthUser) {
  const project = await prisma.project.findUnique({
    where: { id: projectId },
    select: { clientId: true }
  });

  if (!project) {
    return null;
  }

  const allowed = await canAccessProject(user, projectId);
  if (!allowed) {
    return "FORBIDDEN" as const;
  }

  return prisma.label.upsert({
    where: {
      clientId_name: {
        clientId: project.clientId,
        name: payload.name
      }
    },
    update: {
      color: payload.color
    },
    create: {
      clientId: project.clientId,
      name: payload.name,
      color: payload.color
    }
  });
}

export async function assignLabel(taskId: string, labelId: string, user: AuthUser) {
  const allowed = await canAccessTask(user, taskId);
  if (!allowed) {
    return "FORBIDDEN" as const;
  }

  const [task, label] = await Promise.all([
    prisma.task.findUnique({ where: { id: taskId }, select: { id: true } }),
    prisma.label.findUnique({ where: { id: labelId } })
  ]);

  if (!task || !label) {
    return null;
  }

  return prisma.taskLabel.upsert({
    where: {
      taskId_labelId: {
        taskId,
        labelId
      }
    },
    update: {},
    create: {
      taskId,
      labelId
    }
  });
}

export async function removeLabel(taskId: string, labelId: string, user: AuthUser) {
  const allowed = await canAccessTask(user, taskId);
  if (!allowed) {
    return "FORBIDDEN" as const;
  }

  const existing = await prisma.taskLabel.findUnique({
    where: {
      taskId_labelId: {
        taskId,
        labelId
      }
    }
  });

  if (!existing) {
    return null;
  }

  await prisma.taskLabel.delete({
    where: {
      taskId_labelId: {
        taskId,
        labelId
      }
    }
  });

  return existing;
}
