import { Router } from "express";
import { z } from "zod";
import { authenticate } from "../../middleware/auth.js";
import { authorize } from "../../middleware/rbac.js";
import {
  createClient,
  createClientUser,
  listClients,
  listClientUsers,
  setClientUserStatus,
  updateClient
} from "./clients.service.js";

const createClientSchema = z.object({
  name: z.string().min(2),
  description: z.string().max(3000).optional(),
  contact: z
    .object({
      fullName: z.string().min(2),
      email: z.string().email(),
      password: z.string().min(8)
    })
    .optional()
});

const updateClientSchema = z.object({
  name: z.string().min(2).optional(),
  description: z.string().max(3000).nullable().optional()
});

const createClientUserSchema = z.object({
  fullName: z.string().min(2),
  email: z.string().email(),
  password: z.string().min(8),
  isActive: z.boolean().optional()
});

const updateClientUserSchema = z.object({
  isActive: z.boolean()
});

export const clientsRouter = Router();

clientsRouter.use(authenticate);
clientsRouter.use(authorize("ADMIN", "PROJECT_MANAGER"));

clientsRouter.get("/clients", async (_req, res) => {
  const clients = await listClients();
  return res.json(clients);
});

clientsRouter.post("/clients", async (req, res) => {
  const parsed = createClientSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({
      message: "Payload inválido",
      errors: parsed.error.flatten()
    });
  }

  try {
    const client = await createClient(parsed.data);
    return res.status(201).json(client);
  } catch (error) {
    return res.status(400).json({ message: (error as Error).message });
  }
});

clientsRouter.patch("/clients/:clientId", async (req, res) => {
  const parsed = updateClientSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({
      message: "Payload inválido",
      errors: parsed.error.flatten()
    });
  }

  try {
    const client = await updateClient(req.params.clientId, parsed.data);
    if (!client) {
      return res.status(404).json({ message: "Cliente no encontrado" });
    }

    return res.json(client);
  } catch (error) {
    return res.status(400).json({ message: (error as Error).message });
  }
});

clientsRouter.get("/clients/:clientId/users", async (req, res) => {
  const users = await listClientUsers(req.params.clientId);
  if (!users) {
    return res.status(404).json({ message: "Cliente no encontrado" });
  }

  return res.json(users);
});

clientsRouter.post("/clients/:clientId/users", async (req, res) => {
  const parsed = createClientUserSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({
      message: "Payload inválido",
      errors: parsed.error.flatten()
    });
  }

  try {
    const user = await createClientUser(req.params.clientId, parsed.data);
    if (!user) {
      return res.status(404).json({ message: "Cliente no encontrado" });
    }

    return res.status(201).json(user);
  } catch (error) {
    return res.status(400).json({ message: (error as Error).message });
  }
});

clientsRouter.patch("/clients/:clientId/users/:userId", async (req, res) => {
  const parsed = updateClientUserSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({
      message: "Payload inválido",
      errors: parsed.error.flatten()
    });
  }

  const user = await setClientUserStatus(req.params.clientId, req.params.userId, parsed.data.isActive);
  if (!user) {
    return res.status(404).json({ message: "Usuario cliente no encontrado" });
  }

  return res.json(user);
});
