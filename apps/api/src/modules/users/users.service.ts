import type { UserRole } from "@prisma/client";
import { prisma } from "../../config/prisma.js";
import { hashPassword } from "../../utils/password.js";

type UsersScope = "all" | "internal" | "client";

type CreateUserInput = {
  fullName: string;
  email: string;
  password: string;
  role: UserRole;
  isActive?: boolean;
  clientId?: string | null;
};

type UpdateUserInput = {
  fullName?: string;
  email?: string;
  password?: string;
  role?: UserRole;
  isActive?: boolean;
  clientId?: string | null;
};

function internalRoles(): UserRole[] {
  return ["ADMIN", "PROJECT_MANAGER", "DEVELOPER"];
}

function buildListWhere(role?: UserRole, scope: UsersScope = "all") {
  if (role) {
    return { role };
  }

  if (scope === "internal") {
    return { role: { in: internalRoles() } };
  }

  if (scope === "client") {
    return { role: "CLIENT" as const };
  }

  return {};
}

function normalizeRoleClientConstraint(role: UserRole, clientId?: string | null) {
  if (role === "CLIENT") {
    if (!clientId) {
      throw new Error("Los usuarios CLIENT requieren clientId");
    }
    return clientId;
  }

  return null;
}

export async function listUsers(input: { role?: UserRole; scope?: UsersScope }) {
  return prisma.user.findMany({
    where: buildListWhere(input.role, input.scope ?? "all"),
    select: {
      id: true,
      fullName: true,
      email: true,
      role: true,
      isActive: true,
      clientId: true,
      createdAt: true,
      updatedAt: true,
      client: {
        select: {
          id: true,
          name: true
        }
      }
    },
    orderBy: [{ role: "asc" }, { fullName: "asc" }]
  });
}

export async function getUserById(userId: string) {
  return prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      fullName: true,
      email: true,
      role: true,
      isActive: true,
      clientId: true,
      createdAt: true,
      updatedAt: true,
      client: {
        select: {
          id: true,
          name: true
        }
      }
    }
  });
}

export async function createUser(input: CreateUserInput) {
  const passwordHash = await hashPassword(input.password);
  const clientId = normalizeRoleClientConstraint(input.role, input.clientId);

  return prisma.user.create({
    data: {
      fullName: input.fullName,
      email: input.email,
      passwordHash,
      role: input.role,
      isActive: input.isActive ?? true,
      clientId
    },
    select: {
      id: true,
      fullName: true,
      email: true,
      role: true,
      isActive: true,
      clientId: true,
      createdAt: true,
      updatedAt: true,
      client: {
        select: {
          id: true,
          name: true
        }
      }
    }
  });
}

export async function updateUser(userId: string, input: UpdateUserInput) {
  const existing = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      role: true,
      clientId: true
    }
  });

  if (!existing) {
    return null;
  }

  const finalRole = input.role ?? existing.role;
  const finalClientId = normalizeRoleClientConstraint(finalRole, input.clientId ?? existing.clientId);

  const data: {
    fullName?: string;
    email?: string;
    passwordHash?: string;
    role?: UserRole;
    isActive?: boolean;
    clientId?: string | null;
  } = {
    fullName: input.fullName,
    email: input.email,
    role: input.role,
    isActive: input.isActive,
    clientId: finalClientId
  };

  if (input.password) {
    data.passwordHash = await hashPassword(input.password);
  }

  return prisma.user.update({
    where: {
      id: userId
    },
    data,
    select: {
      id: true,
      fullName: true,
      email: true,
      role: true,
      isActive: true,
      clientId: true,
      createdAt: true,
      updatedAt: true,
      client: {
        select: {
          id: true,
          name: true
        }
      }
    }
  });
}

export async function deleteUser(userId: string, actorId: string) {
  if (userId === actorId) {
    throw new Error("No puedes eliminar tu propio usuario");
  }

  const existing = await prisma.user.findUnique({ where: { id: userId } });
  if (!existing) {
    return null;
  }

  await prisma.user.delete({ where: { id: userId } });

  return {
    id: existing.id,
    fullName: existing.fullName,
    email: existing.email
  };
}
