import { UserRole } from "@prisma/client";
import type { NextFunction, Request, Response } from "express";
import { verifyToken } from "../utils/jwt.js";

const userRoleSet = new Set<UserRole>([
  UserRole.ADMIN,
  UserRole.PROJECT_MANAGER,
  UserRole.DEVELOPER,
  UserRole.CLIENT
]);

function parseRole(role: string): UserRole | null {
  return userRoleSet.has(role as UserRole) ? (role as UserRole) : null;
}

export function authenticate(req: Request, res: Response, next: NextFunction) {
  const header = req.headers.authorization;

  if (!header || !header.startsWith("Bearer ")) {
    return res.status(401).json({ message: "Token requerido" });
  }

  const token = header.slice(7);

  try {
    const payload = verifyToken(token);
    const role = parseRole(payload.role);
    if (!role) {
      return res.status(401).json({ message: "Token inválido" });
    }

    req.user = {
      id: payload.sub,
      role,
      clientId: payload.clientId
    };
    return next();
  } catch {
    return res.status(401).json({ message: "Token inválido" });
  }
}

export function optionalAuth(req: Request, _res: Response, next: NextFunction) {
  const header = req.headers.authorization;
  if (!header || !header.startsWith("Bearer ")) {
    return next();
  }

  try {
    const payload = verifyToken(header.slice(7));
    const role = parseRole(payload.role);
    if (!role) {
      return next();
    }

    req.user = {
      id: payload.sub,
      role,
      clientId: payload.clientId
    };
  } catch {
    // ignore invalid optional token
  }

  return next();
}
