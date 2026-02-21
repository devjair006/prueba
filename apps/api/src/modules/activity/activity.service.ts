import { Prisma } from "@prisma/client";
import type { ActivityType } from "@prisma/client";
import { prisma } from "../../config/prisma.js";
import { emitToProject } from "../../realtime/socket.js";

type ActivityInput = {
  projectId?: string;
  taskId?: string;
  actorId?: string;
  type: ActivityType;
  description: string;
  metadata?: Record<string, unknown>;
};

function toJsonValue(metadata?: Record<string, unknown>) {
  return metadata as Prisma.InputJsonValue | undefined;
}

export async function logActivity(input: ActivityInput) {
  const activity = await prisma.activityLog.create({
    data: {
      projectId: input.projectId,
      taskId: input.taskId,
      actorId: input.actorId,
      type: input.type,
      description: input.description,
      metadata: toJsonValue(input.metadata)
    }
  });

  if (input.projectId) {
    emitToProject(input.projectId, "activity:new", activity);
  }
}

export async function listTaskActivity(taskId: string) {
  return prisma.activityLog.findMany({
    where: { taskId },
    include: {
      actor: {
        select: { id: true, fullName: true, role: true }
      }
    },
    orderBy: { createdAt: "desc" }
  });
}
