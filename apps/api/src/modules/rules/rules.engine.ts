import { Prisma } from "@prisma/client";
import { prisma } from "../../config/prisma.js";
import { logActivity } from "../activity/activity.service.js";
import { notifyProjectMembers, notifyUsers } from "../notifications/notifications.service.js";
import type { RuleAction, TaskStatusRuleCondition } from "./rules.service.js";

type TaskStatusContext = {
  actorId: string;
  projectId: string;
  projectName: string;
  taskId: string;
  taskTitle: string;
  previousStatus: string;
  nextStatus: string;
  requiresApproval: boolean;
  clientId: string;
};

function matchesCondition(condition: TaskStatusRuleCondition | undefined, context: TaskStatusContext) {
  if (!condition) {
    return true;
  }

  if (condition.fromStatus && condition.fromStatus !== context.previousStatus) {
    return false;
  }

  if (condition.toStatus && condition.toStatus !== context.nextStatus) {
    return false;
  }

  if (condition.projectId && condition.projectId !== context.projectId) {
    return false;
  }

  if (typeof condition.requiresApproval === "boolean" && condition.requiresApproval !== context.requiresApproval) {
    return false;
  }

  return true;
}

function renderTemplate(text: string, context: TaskStatusContext) {
  return text
    .replaceAll("{{taskTitle}}", context.taskTitle)
    .replaceAll("{{projectName}}", context.projectName)
    .replaceAll("{{statusFrom}}", context.previousStatus)
    .replaceAll("{{statusTo}}", context.nextStatus)
    .replaceAll("{{taskId}}", context.taskId)
    .replaceAll("{{projectId}}", context.projectId);
}

function parseConditions(value: Prisma.JsonValue | null): TaskStatusRuleCondition | undefined {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return undefined;
  }

  return value as unknown as TaskStatusRuleCondition;
}

function parseActions(value: Prisma.JsonValue): RuleAction[] {
  if (!Array.isArray(value)) {
    return [];
  }

  return value as unknown as RuleAction[];
}

async function executeRuleAction(action: RuleAction, context: TaskStatusContext) {
  if (action.type === "EMAIL_CLIENT") {
    const clientUsers = await prisma.user.findMany({
      where: {
        role: "CLIENT",
        clientId: context.clientId,
        isActive: true
      },
      select: {
        id: true
      }
    });

    const clientUserIds = clientUsers.map((user) => user.id);

    if (clientUserIds.length) {
      await notifyUsers(clientUserIds, {
        type: "TASK_COMPLETED",
        title: action.title
          ? renderTemplate(action.title, context)
          : `Actualización de tarea: ${context.taskTitle}`,
        body: action.body
          ? renderTemplate(action.body, context)
          : `La tarea \"${context.taskTitle}\" cambió de ${context.previousStatus} a ${context.nextStatus}.`,
        metadata: {
          source: "rules-engine",
          taskId: context.taskId,
          projectId: context.projectId
        }
      });
    }

    await logActivity({
      projectId: context.projectId,
      taskId: context.taskId,
      actorId: context.actorId,
      type: "UPDATED",
      description: "Regla ejecutada: EMAIL_CLIENT",
      metadata: {
        taskId: context.taskId,
        projectId: context.projectId
      }
    });

    return;
  }

  if (action.type === "CREATE_NOTIFICATION") {
    await notifyProjectMembers(
      context.projectId,
      {
        type: "NEW_COMMENT",
        title: action.title
          ? renderTemplate(action.title, context)
          : `Regla automática en ${context.taskTitle}`,
        body: action.body
          ? renderTemplate(action.body, context)
          : `Regla disparada para la tarea ${context.taskTitle}.`,
        metadata: {
          source: "rules-engine",
          taskId: context.taskId,
          projectId: context.projectId
        }
      },
      undefined
    );
  }
}

export async function runTaskStatusRules(context: TaskStatusContext) {
  const rules = await prisma.automationRule.findMany({
    where: {
      isActive: true,
      triggerEntity: "TASK",
      triggerEvent: "STATUS_CHANGED"
    },
    orderBy: {
      createdAt: "asc"
    }
  });

  for (const rule of rules) {
    const condition = parseConditions(rule.conditions as Prisma.JsonValue | null);
    const matches = matchesCondition(condition, context);

    if (!matches) {
      await prisma.ruleExecution.create({
        data: {
          ruleId: rule.id,
          taskId: context.taskId,
          projectId: context.projectId,
          result: "SKIPPED",
          details: {
            reason: "condition-not-matched",
            previousStatus: context.previousStatus,
            nextStatus: context.nextStatus
          }
        }
      });
      continue;
    }

    try {
      const actions = parseActions(rule.actions as Prisma.JsonValue);

      for (const action of actions) {
        await executeRuleAction(action, context);
      }

      await prisma.ruleExecution.create({
        data: {
          ruleId: rule.id,
          taskId: context.taskId,
          projectId: context.projectId,
          result: "SUCCESS",
          details: {
            actionsCount: actions.length,
            previousStatus: context.previousStatus,
            nextStatus: context.nextStatus
          }
        }
      });
    } catch (error) {
      await prisma.ruleExecution.create({
        data: {
          ruleId: rule.id,
          taskId: context.taskId,
          projectId: context.projectId,
          result: "FAILED",
          details: {
            message: (error as Error).message
          }
        }
      });
    }
  }
}
