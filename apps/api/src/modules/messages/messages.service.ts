import type { UserRole } from "@prisma/client";
import { prisma } from "../../config/prisma.js";
import { canAccessTask } from "../../utils/tenant.js";

type AuthUser = {
  id: string;
  role: UserRole;
  clientId: string | null;
};

function statusLabel(status: string) {
  const map: Record<string, string> = {
    BACKLOG: "Backlog",
    TODO: "Por hacer",
    IN_PROGRESS: "En progreso",
    IN_REVIEW: "En revisión",
    READY_FOR_CLIENT: "Lista para cliente",
    DONE: "Completada",
    BLOCKED: "Bloqueada",
    SCOPE_PENDING_APPROVAL: "Pendiente aprobación de alcance"
  };

  return map[status] ?? status;
}

export async function generateTaskMessage(taskId: string, user: AuthUser) {
  const allowed = await canAccessTask(user, taskId);
  if (!allowed) {
    return null;
  }

  const task = await prisma.task.findUnique({
    where: { id: taskId },
    include: {
      project: {
        select: { name: true }
      },
      evidences: {
        orderBy: { createdAt: "desc" },
        take: 3
      }
    }
  });

  if (!task) {
    return null;
  }

  const evidenceLines = task.evidences.length
    ? task.evidences.map((e, i) => `${i + 1}. ${e.description}: ${e.imageUrl}`).join("\n")
    : "No se adjuntaron evidencias todavía.";

  const message = [
    "Hola, buen día.",
    `Hemos actualizado la tarea \"${task.title}\" del proyecto \"${task.project.name}\".`,
    `Estado actual: ${statusLabel(task.status)}.`,
    task.description ? `Resumen: ${task.description}` : undefined,
    "Evidencias:",
    evidenceLines,
    task.requiresApproval
      ? "Esta tarea requiere tu aprobación formal. Puedes aprobar/rechazar desde el enlace compartido."
      : undefined,
    "Quedamos atentos a tus comentarios."
  ]
    .filter(Boolean)
    .join("\n\n");

  const draft = await prisma.messageDraft.create({
    data: {
      taskId: task.id,
      content: message,
      generatedById: user.id
    }
  });

  return {
    draftId: draft.id,
    message
  };
}

export async function listTaskMessageDrafts(taskId: string, user: AuthUser) {
  const allowed = await canAccessTask(user, taskId);
  if (!allowed) {
    return null;
  }

  return prisma.messageDraft.findMany({
    where: { taskId },
    include: {
      generatedBy: {
        select: { id: true, fullName: true, role: true }
      }
    },
    orderBy: { createdAt: "desc" },
    take: 20
  });
}
