import { UserRole } from "@prisma/client";
import { Router } from "express";
import { z } from "zod";
import { authenticate } from "../../middleware/auth.js";
import { authorize } from "../../middleware/rbac.js";
import { createUser, deleteUser, getUserById, listUsers, updateUser } from "./users.service.js";

const roleSchema = z.nativeEnum(UserRole);

const listUsersQuerySchema = z.object({
  role: roleSchema.optional(),
  scope: z.enum(["all", "internal", "client"]).optional()
});

const createUserSchema = z.object({
  fullName: z.string().min(2),
  email: z.string().email(),
  password: z.string().min(8),
  role: roleSchema,
  isActive: z.boolean().optional(),
  clientId: z.string().uuid().nullable().optional()
});

const updateUserSchema = z.object({
  fullName: z.string().min(2).optional(),
  email: z.string().email().optional(),
  password: z.string().min(8).optional(),
  role: roleSchema.optional(),
  isActive: z.boolean().optional(),
  clientId: z.string().uuid().nullable().optional()
});

export const usersRouter = Router();

usersRouter.use(authenticate);
usersRouter.use(authorize("ADMIN"));

usersRouter.get("/users", async (req, res) => {
  const parsed = listUsersQuerySchema.safeParse(req.query);
  if (!parsed.success) {
    return res.status(400).json({
      message: "Query inválida",
      errors: parsed.error.flatten()
    });
  }

  const users = await listUsers({
    role: parsed.data.role,
    scope: parsed.data.scope
  });

  return res.json(users);
});

usersRouter.get("/users/:userId", async (req, res) => {
  const user = await getUserById(req.params.userId);
  if (!user) {
    return res.status(404).json({ message: "Usuario no encontrado" });
  }

  return res.json(user);
});

usersRouter.post("/users", async (req, res) => {
  const parsed = createUserSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({
      message: "Payload inválido",
      errors: parsed.error.flatten()
    });
  }

  try {
    const user = await createUser(parsed.data);
    return res.status(201).json(user);
  } catch (error) {
    return res.status(400).json({ message: (error as Error).message });
  }
});

usersRouter.patch("/users/:userId", async (req, res) => {
  const parsed = updateUserSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({
      message: "Payload inválido",
      errors: parsed.error.flatten()
    });
  }

  try {
    const user = await updateUser(req.params.userId, parsed.data);
    if (!user) {
      return res.status(404).json({ message: "Usuario no encontrado" });
    }

    return res.json(user);
  } catch (error) {
    return res.status(400).json({ message: (error as Error).message });
  }
});

usersRouter.delete("/users/:userId", async (req, res) => {
  try {
    const deleted = await deleteUser(req.params.userId, req.user!.id);
    if (!deleted) {
      return res.status(404).json({ message: "Usuario no encontrado" });
    }

    return res.json({ message: "Usuario eliminado", user: deleted });
  } catch (error) {
    return res.status(400).json({ message: (error as Error).message });
  }
});
