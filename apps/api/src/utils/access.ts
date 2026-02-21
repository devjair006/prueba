import type { UserRole } from "@prisma/client";

export function isInternalRole(role: UserRole) {
  return role === "ADMIN" || role === "PROJECT_MANAGER" || role === "DEVELOPER";
}

export function canManageProjects(role: UserRole) {
  return role === "ADMIN" || role === "PROJECT_MANAGER";
}
