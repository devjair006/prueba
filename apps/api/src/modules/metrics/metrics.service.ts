import type { Prisma, UserRole } from "@prisma/client";
import { prisma } from "../../config/prisma.js";

type AuthUser = {
  id: string;
  role: UserRole;
  clientId: string | null;
};

function buildTaskWhere(user: AuthUser, from?: Date, to?: Date): Prisma.TaskWhereInput {
  const dateRange: Prisma.DateTimeFilter | undefined =
    from || to
      ? {
          gte: from,
          lte: to
        }
      : undefined;

  if (user.role === "CLIENT") {
    return {
      project: {
        clientId: user.clientId ?? undefined
      },
      ...(dateRange ? { updatedAt: dateRange } : {})
    };
  }

  if (user.role === "DEVELOPER") {
    return {
      OR: [
        { assigneeId: user.id },
        {
          project: {
            members: {
              some: {
                userId: user.id
              }
            }
          }
        }
      ],
      ...(dateRange ? { updatedAt: dateRange } : {})
    };
  }

  return {
    ...(dateRange ? { updatedAt: dateRange } : {})
  };
}

export async function getMetricsOverview(user: AuthUser, from?: Date, to?: Date) {
  const where = buildTaskWhere(user, from, to);

  const tasks = await prisma.task.findMany({
    where,
    include: {
      project: {
        select: { id: true, name: true }
      },
      assignee: {
        select: { id: true, fullName: true }
      }
    }
  });

  const now = new Date();

  const totalTasks = tasks.length;
  const completedTasks = tasks.filter((task) => task.status === "DONE").length;
  const delayedTasks = tasks.filter((task) => task.dueDate && task.dueDate < now && task.status !== "DONE").length;

  const totalEstimatedHours = tasks.reduce((acc, task) => acc + Number(task.estimatedHours ?? 0), 0);
  const totalRealHours = tasks.reduce((acc, task) => acc + task.realTimeSeconds / 3600, 0);

  const projectMap = new Map<string, { projectId: string; projectName: string; seconds: number; tasks: number }>();
  const developerMap = new Map<string, { userId: string; fullName: string; seconds: number; tasks: number }>();

  for (const task of tasks) {
    const existingProject = projectMap.get(task.projectId) ?? {
      projectId: task.projectId,
      projectName: task.project.name,
      seconds: 0,
      tasks: 0
    };

    existingProject.seconds += task.realTimeSeconds;
    existingProject.tasks += 1;
    projectMap.set(task.projectId, existingProject);

    if (task.assignee) {
      const existingDeveloper = developerMap.get(task.assignee.id) ?? {
        userId: task.assignee.id,
        fullName: task.assignee.fullName,
        seconds: 0,
        tasks: 0
      };

      existingDeveloper.seconds += task.realTimeSeconds;
      existingDeveloper.tasks += 1;
      developerMap.set(task.assignee.id, existingDeveloper);
    }
  }

  const productivity = totalTasks === 0 ? 0 : Number(((completedTasks / totalTasks) * 100).toFixed(2));

  return {
    summary: {
      totalTasks,
      completedTasks,
      delayedTasks,
      totalEstimatedHours: Number(totalEstimatedHours.toFixed(2)),
      totalRealHours: Number(totalRealHours.toFixed(2)),
      productivity
    },
    timeByProject: Array.from(projectMap.values())
      .map((item) => ({
        ...item,
        hours: Number((item.seconds / 3600).toFixed(2))
      }))
      .sort((a, b) => b.seconds - a.seconds),
    timeByDeveloper: Array.from(developerMap.values())
      .map((item) => ({
        ...item,
        hours: Number((item.seconds / 3600).toFixed(2))
      }))
      .sort((a, b) => b.seconds - a.seconds)
  };
}
