import { Prisma } from "@prisma/client";
import { prisma } from "../../config/prisma.js";

export type TaskStatusRuleCondition = {
  fromStatus?: string;
  toStatus?: string;
  projectId?: string;
  requiresApproval?: boolean;
};

export type RuleAction = {
  type: "EMAIL_CLIENT" | "CREATE_NOTIFICATION";
  title?: string;
  body?: string;
  audience?: "CLIENT" | "PROJECT_MEMBERS";
};

export type CreateRuleInput = {
  name: string;
  description?: string;
  isActive?: boolean;
  triggerEntity: "TASK";
  triggerEvent: "STATUS_CHANGED";
  conditions?: TaskStatusRuleCondition;
  actions: RuleAction[];
};

export type UpdateRuleInput = {
  name?: string;
  description?: string | null;
  isActive?: boolean;
  conditions?: TaskStatusRuleCondition;
  actions?: RuleAction[];
};

function toJson(value: unknown) {
  return value as Prisma.InputJsonValue;
}

export async function listRules() {
  return prisma.automationRule.findMany({
    include: {
      createdBy: {
        select: {
          id: true,
          fullName: true,
          email: true
        }
      }
    },
    orderBy: [{ isActive: "desc" }, { createdAt: "desc" }]
  });
}

export async function createRule(input: CreateRuleInput, actorId: string) {
  return prisma.automationRule.create({
    data: {
      name: input.name,
      description: input.description,
      isActive: input.isActive ?? true,
      triggerEntity: input.triggerEntity,
      triggerEvent: input.triggerEvent,
      conditions: input.conditions ? toJson(input.conditions) : undefined,
      actions: toJson(input.actions),
      createdById: actorId
    }
  });
}

export async function updateRule(ruleId: string, input: UpdateRuleInput) {
  const exists = await prisma.automationRule.findUnique({ where: { id: ruleId } });
  if (!exists) {
    return null;
  }

  return prisma.automationRule.update({
    where: { id: ruleId },
    data: {
      name: input.name,
      description: input.description,
      isActive: input.isActive,
      conditions: input.conditions ? toJson(input.conditions) : undefined,
      actions: input.actions ? toJson(input.actions) : undefined
    }
  });
}

export async function deleteRule(ruleId: string) {
  const exists = await prisma.automationRule.findUnique({ where: { id: ruleId } });
  if (!exists) {
    return null;
  }

  await prisma.automationRule.delete({ where: { id: ruleId } });
  return exists;
}
