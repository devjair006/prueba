export type UserRole = "ADMIN" | "PROJECT_MANAGER" | "DEVELOPER" | "CLIENT";

export type User = {
  id: string;
  fullName: string;
  email: string;
  role: UserRole;
  clientId: string | null;
  isActive?: boolean;
  createdAt?: string;
  updatedAt?: string;
  client?: {
    id: string;
    name: string;
  } | null;
};

export type Client = {
  id: string;
  name: string;
  description?: string | null;
  createdAt?: string;
  _count?: {
    projects: number;
    users: number;
  };
  users?: Array<{
    id: string;
    fullName: string;
    email: string;
    isActive: boolean;
    createdAt: string;
  }>;
};

export type ProjectStatus = "PLANNING" | "ACTIVE" | "ON_HOLD" | "COMPLETED" | "CANCELLED";
export type Priority = "LOW" | "MEDIUM" | "HIGH" | "URGENT";

export type Project = {
  id: string;
  name: string;
  description?: string | null;
  status: ProjectStatus;
  priority: Priority;
  startDate?: string | null;
  endEstimated?: string | null;
  clientId: string;
  client?: {
    id: string;
    name: string;
  };
  _count?: {
    tasks: number;
  };
};

export type TaskStatus =
  | "BACKLOG"
  | "TODO"
  | "IN_PROGRESS"
  | "IN_REVIEW"
  | "READY_FOR_CLIENT"
  | "DONE"
  | "BLOCKED"
  | "SCOPE_PENDING_APPROVAL";

export type TaskType = "NORMAL" | "ADDITIONAL";

export type Task = {
  id: string;
  projectId: string;
  title: string;
  description?: string | null;
  status: TaskStatus;
  priority: Priority;
  estimatedHours?: number | null;
  realTimeSeconds: number;
  assigneeId?: string | null;
  dueDate?: string | null;
  type: TaskType;
  requiresApproval: boolean;
  approved: boolean;
  clientApprovalTimestamp?: string | null;
  clientSignatureName?: string | null;
  linkPublicToken?: string | null;
  outOfScopeReason?: string | null;
  assignee?: {
    id: string;
    fullName: string;
    role: UserRole;
  } | null;
  evidences?: Evidence[];
  approvals?: Approval[];
  comments?: Comment[];
  _count?: {
    evidences: number;
    comments: number;
    approvals?: number;
  };
};

export type Evidence = {
  id: string;
  taskId: string;
  imageUrl: string;
  description: string;
  createdAt: string;
};

export type Approval = {
  id: string;
  taskId: string;
  status: "APPROVED" | "REJECTED" | "PENDING";
  comments?: string | null;
  signatureName: string;
  ipAddress?: string | null;
  createdAt: string;
};

export type Comment = {
  id: string;
  taskId: string;
  body: string;
  isInternal: boolean;
  createdAt: string;
  author?: {
    id: string;
    fullName: string;
    role: UserRole;
  } | null;
};

export type Notification = {
  id: string;
  title: string;
  body: string;
  type: string;
  isRead: boolean;
  createdAt: string;
};

export const TASK_STATUSES: TaskStatus[] = [
  "BACKLOG",
  "TODO",
  "IN_PROGRESS",
  "IN_REVIEW",
  "READY_FOR_CLIENT",
  "DONE",
  "BLOCKED",
  "SCOPE_PENDING_APPROVAL"
];

export const STATUS_LABELS: Record<TaskStatus, string> = {
  BACKLOG: "Backlog",
  TODO: "To Do",
  IN_PROGRESS: "In Progress",
  IN_REVIEW: "In Review",
  READY_FOR_CLIENT: "Ready for Client",
  DONE: "Done",
  BLOCKED: "Blocked",
  SCOPE_PENDING_APPROVAL: "Scope Approval"
};

export const PRIORITY_COLORS: Record<Priority, string> = {
  LOW: "var(--priority-low)",
  MEDIUM: "var(--priority-medium)",
  HIGH: "var(--priority-high)",
  URGENT: "var(--priority-urgent)"
};
