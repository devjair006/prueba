import { Router } from "express";
import { UserRole } from "@prisma/client";
import { prisma } from "../../config/prisma.js";
import { authenticate } from "../../middleware/auth.js";
import { authorize } from "../../middleware/rbac.js";

export const metaRouter = Router();

metaRouter.use(authenticate);

metaRouter.get("/meta/clients", authorize("ADMIN", "PROJECT_MANAGER"), async (_req, res) => {
  const clients = await prisma.client.findMany({
    orderBy: { name: "asc" }
  });

  return res.json(clients);
});

metaRouter.get("/meta/users", authorize("ADMIN", "PROJECT_MANAGER"), async (req, res) => {
  const role = typeof req.query.role === "string" ? req.query.role : undefined;
  const normalizedRole = role && Object.values(UserRole).includes(role as UserRole) ? (role as UserRole) : undefined;

  const users = await prisma.user.findMany({
    where: {
      isActive: true,
      ...(normalizedRole ? { role: normalizedRole } : {})
    },
    select: {
      id: true,
      fullName: true,
      email: true,
      role: true,
      clientId: true
    },
    orderBy: { fullName: "asc" }
  });

  return res.json(users);
});
