-- Enums
CREATE TYPE "UserRole" AS ENUM ('ADMIN', 'PROJECT_MANAGER', 'DEVELOPER', 'CLIENT');
CREATE TYPE "ProjectStatus" AS ENUM ('PLANNING', 'ACTIVE', 'ON_HOLD', 'COMPLETED', 'CANCELLED');
CREATE TYPE "Priority" AS ENUM ('LOW', 'MEDIUM', 'HIGH', 'URGENT');
CREATE TYPE "TaskStatus" AS ENUM ('BACKLOG', 'TODO', 'IN_PROGRESS', 'IN_REVIEW', 'READY_FOR_CLIENT', 'DONE', 'BLOCKED', 'SCOPE_PENDING_APPROVAL');
CREATE TYPE "TaskType" AS ENUM ('NORMAL', 'ADDITIONAL');
CREATE TYPE "ApprovalStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED');
CREATE TYPE "NotificationType" AS ENUM ('TASK_ASSIGNED', 'TASK_COMPLETED', 'CLIENT_APPROVAL', 'NEW_COMMENT', 'SCOPE_CHANGE');
CREATE TYPE "ShareTargetType" AS ENUM ('PROJECT', 'TASK');
CREATE TYPE "ActivityType" AS ENUM ('CREATED', 'UPDATED', 'STATUS_CHANGED', 'COMMENTED', 'EVIDENCE_UPLOADED', 'APPROVAL_SENT', 'APPROVAL_DECISION', 'TIMER_STARTED', 'TIMER_PAUSED', 'TIMER_STOPPED');

-- Core tables
CREATE TABLE "clients" (
  "id" UUID PRIMARY KEY,
  "name" TEXT NOT NULL,
  "description" TEXT,
  "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE "users" (
  "id" UUID PRIMARY KEY,
  "clientId" UUID REFERENCES "clients"("id") ON DELETE SET NULL,
  "fullName" TEXT NOT NULL,
  "email" TEXT NOT NULL UNIQUE,
  "passwordHash" TEXT NOT NULL,
  "role" "UserRole" NOT NULL,
  "isActive" BOOLEAN NOT NULL DEFAULT TRUE,
  "avatarUrl" TEXT,
  "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX "users_clientId_idx" ON "users"("clientId");

CREATE TABLE "projects" (
  "id" UUID PRIMARY KEY,
  "clientId" UUID NOT NULL REFERENCES "clients"("id") ON DELETE CASCADE,
  "name" TEXT NOT NULL,
  "description" TEXT,
  "status" "ProjectStatus" NOT NULL DEFAULT 'PLANNING',
  "startDate" TIMESTAMPTZ,
  "endEstimated" TIMESTAMPTZ,
  "priority" "Priority" NOT NULL DEFAULT 'MEDIUM',
  "createdById" UUID REFERENCES "users"("id") ON DELETE SET NULL,
  "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX "projects_clientId_idx" ON "projects"("clientId");
CREATE INDEX "projects_status_idx" ON "projects"("status");

CREATE TABLE "project_members" (
  "projectId" UUID NOT NULL REFERENCES "projects"("id") ON DELETE CASCADE,
  "userId" UUID NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "role" "UserRole" NOT NULL,
  "joinedAt" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY ("projectId", "userId")
);

CREATE TABLE "tasks" (
  "id" UUID PRIMARY KEY,
  "projectId" UUID NOT NULL REFERENCES "projects"("id") ON DELETE CASCADE,
  "title" TEXT NOT NULL,
  "description" TEXT,
  "status" "TaskStatus" NOT NULL DEFAULT 'TODO',
  "priority" "Priority" NOT NULL DEFAULT 'MEDIUM',
  "estimatedHours" NUMERIC(8,2),
  "realTimeSeconds" INTEGER NOT NULL DEFAULT 0,
  "assigneeId" UUID REFERENCES "users"("id") ON DELETE SET NULL,
  "startDate" TIMESTAMPTZ,
  "endDate" TIMESTAMPTZ,
  "dueDate" TIMESTAMPTZ,
  "type" "TaskType" NOT NULL DEFAULT 'NORMAL',
  "requiresApproval" BOOLEAN NOT NULL DEFAULT FALSE,
  "approved" BOOLEAN NOT NULL DEFAULT FALSE,
  "clientApprovalTimestamp" TIMESTAMPTZ,
  "clientSignatureName" TEXT,
  "linkPublicToken" TEXT UNIQUE,
  "outOfScopeReason" TEXT,
  "createdById" UUID REFERENCES "users"("id") ON DELETE SET NULL,
  "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX "tasks_projectId_idx" ON "tasks"("projectId");
CREATE INDEX "tasks_assigneeId_idx" ON "tasks"("assigneeId");
CREATE INDEX "tasks_status_idx" ON "tasks"("status");

CREATE TABLE "time_entries" (
  "id" UUID PRIMARY KEY,
  "taskId" UUID NOT NULL REFERENCES "tasks"("id") ON DELETE CASCADE,
  "userId" UUID NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "startedAt" TIMESTAMPTZ NOT NULL,
  "endedAt" TIMESTAMPTZ,
  "durationSeconds" INTEGER NOT NULL DEFAULT 0,
  "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX "time_entries_taskId_userId_idx" ON "time_entries"("taskId", "userId");
CREATE INDEX "time_entries_endedAt_idx" ON "time_entries"("endedAt");

CREATE TABLE "evidences" (
  "id" UUID PRIMARY KEY,
  "taskId" UUID NOT NULL REFERENCES "tasks"("id") ON DELETE CASCADE,
  "imageUrl" TEXT NOT NULL,
  "description" TEXT NOT NULL,
  "createdById" UUID REFERENCES "users"("id") ON DELETE SET NULL,
  "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX "evidences_taskId_idx" ON "evidences"("taskId");

CREATE TABLE "approvals" (
  "id" UUID PRIMARY KEY,
  "taskId" UUID NOT NULL REFERENCES "tasks"("id") ON DELETE CASCADE,
  "status" "ApprovalStatus" NOT NULL,
  "comments" TEXT,
  "signatureName" TEXT NOT NULL,
  "ipAddress" TEXT,
  "decidedById" UUID REFERENCES "users"("id") ON DELETE SET NULL,
  "isPublicFlow" BOOLEAN NOT NULL DEFAULT FALSE,
  "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX "approvals_taskId_idx" ON "approvals"("taskId");

CREATE TABLE "comments" (
  "id" UUID PRIMARY KEY,
  "taskId" UUID NOT NULL REFERENCES "tasks"("id") ON DELETE CASCADE,
  "authorId" UUID REFERENCES "users"("id") ON DELETE SET NULL,
  "publicAuthorName" TEXT,
  "body" TEXT NOT NULL,
  "isInternal" BOOLEAN NOT NULL DEFAULT TRUE,
  "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX "comments_taskId_idx" ON "comments"("taskId");

CREATE TABLE "attachments" (
  "id" UUID PRIMARY KEY,
  "taskId" UUID NOT NULL REFERENCES "tasks"("id") ON DELETE CASCADE,
  "fileName" TEXT NOT NULL,
  "fileUrl" TEXT NOT NULL,
  "sizeBytes" INTEGER,
  "uploadedById" UUID REFERENCES "users"("id") ON DELETE SET NULL,
  "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX "attachments_taskId_idx" ON "attachments"("taskId");

CREATE TABLE "labels" (
  "id" UUID PRIMARY KEY,
  "clientId" UUID REFERENCES "clients"("id") ON DELETE SET NULL,
  "name" TEXT NOT NULL,
  "color" TEXT NOT NULL DEFAULT '#5B8DEF',
  "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE ("clientId", "name")
);

CREATE TABLE "task_labels" (
  "taskId" UUID NOT NULL REFERENCES "tasks"("id") ON DELETE CASCADE,
  "labelId" UUID NOT NULL REFERENCES "labels"("id") ON DELETE CASCADE,
  PRIMARY KEY ("taskId", "labelId")
);

CREATE TABLE "notifications" (
  "id" UUID PRIMARY KEY,
  "userId" UUID NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "type" "NotificationType" NOT NULL,
  "title" TEXT NOT NULL,
  "body" TEXT NOT NULL,
  "metadata" JSONB,
  "isRead" BOOLEAN NOT NULL DEFAULT FALSE,
  "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  "readAt" TIMESTAMPTZ
);
CREATE INDEX "notifications_userId_isRead_idx" ON "notifications"("userId", "isRead");

CREATE TABLE "public_links" (
  "id" UUID PRIMARY KEY,
  "token" TEXT NOT NULL UNIQUE,
  "targetType" "ShareTargetType" NOT NULL,
  "projectId" UUID REFERENCES "projects"("id") ON DELETE CASCADE,
  "taskId" UUID REFERENCES "tasks"("id") ON DELETE CASCADE,
  "createdById" UUID REFERENCES "users"("id") ON DELETE SET NULL,
  "expiresAt" TIMESTAMPTZ,
  "revokedAt" TIMESTAMPTZ,
  "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX "public_links_token_idx" ON "public_links"("token");

CREATE TABLE "activity_logs" (
  "id" UUID PRIMARY KEY,
  "projectId" UUID REFERENCES "projects"("id") ON DELETE CASCADE,
  "taskId" UUID REFERENCES "tasks"("id") ON DELETE CASCADE,
  "actorId" UUID REFERENCES "users"("id") ON DELETE SET NULL,
  "type" "ActivityType" NOT NULL,
  "description" TEXT NOT NULL,
  "metadata" JSONB,
  "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX "activity_logs_projectId_createdAt_idx" ON "activity_logs"("projectId", "createdAt");
CREATE INDEX "activity_logs_taskId_createdAt_idx" ON "activity_logs"("taskId", "createdAt");

CREATE TABLE "message_drafts" (
  "id" UUID PRIMARY KEY,
  "taskId" UUID NOT NULL REFERENCES "tasks"("id") ON DELETE CASCADE,
  "content" TEXT NOT NULL,
  "generatedById" UUID REFERENCES "users"("id") ON DELETE SET NULL,
  "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX "message_drafts_taskId_idx" ON "message_drafts"("taskId");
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
