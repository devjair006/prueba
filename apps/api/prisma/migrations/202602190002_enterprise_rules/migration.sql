CREATE TABLE "automation_rules" (
  "id" UUID PRIMARY KEY,
  "name" TEXT NOT NULL,
  "description" TEXT,
  "isActive" BOOLEAN NOT NULL DEFAULT TRUE,
  "triggerEntity" TEXT NOT NULL,
  "triggerEvent" TEXT NOT NULL,
  "conditions" JSONB,
  "actions" JSONB NOT NULL,
  "createdById" UUID REFERENCES "users"("id") ON DELETE SET NULL,
  "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX "automation_rules_isActive_triggerEntity_triggerEvent_idx"
ON "automation_rules"("isActive", "triggerEntity", "triggerEvent");

CREATE TABLE "rule_executions" (
  "id" UUID PRIMARY KEY,
  "ruleId" UUID NOT NULL REFERENCES "automation_rules"("id") ON DELETE CASCADE,
  "taskId" UUID REFERENCES "tasks"("id") ON DELETE SET NULL,
  "projectId" UUID REFERENCES "projects"("id") ON DELETE SET NULL,
  "result" TEXT NOT NULL,
  "details" JSONB,
  "executedAt" TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX "rule_executions_ruleId_executedAt_idx"
ON "rule_executions"("ruleId", "executedAt");

CREATE INDEX "rule_executions_taskId_executedAt_idx"
ON "rule_executions"("taskId", "executedAt");

CREATE INDEX "rule_executions_projectId_executedAt_idx"
ON "rule_executions"("projectId", "executedAt");
