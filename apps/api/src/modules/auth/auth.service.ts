import { prisma } from "../../config/prisma.js";
import { comparePassword } from "../../utils/password.js";
import { signToken } from "../../utils/jwt.js";

export async function login(email: string, password: string) {
  const user = await prisma.user.findUnique({
    where: { email },
    include: {
      client: {
        select: { id: true, name: true }
      }
    }
  });

  if (!user || !user.isActive) {
    return null;
  }

  const isPasswordValid = await comparePassword(password, user.passwordHash);
  if (!isPasswordValid) {
    return null;
  }

  const token = signToken({
    sub: user.id,
    role: user.role,
    clientId: user.clientId ?? null
  });

  return {
    token,
    user: {
      id: user.id,
      fullName: user.fullName,
      email: user.email,
      role: user.role,
      clientId: user.clientId,
      client: user.client
    }
  };
}

export async function getUserById(userId: string) {
  return prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      fullName: true,
      email: true,
      role: true,
      clientId: true,
      client: {
        select: { id: true, name: true }
      }
    }
  });
}
