import { Router } from "express";
import { z } from "zod";
import { authenticate } from "../../middleware/auth.js";
import { getUserById, login } from "./auth.service.js";

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(6)
});

export const authRouter = Router();

authRouter.post("/login", async (req, res) => {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ message: "Payload inválido", errors: parsed.error.flatten() });
  }

  const result = await login(parsed.data.email, parsed.data.password);
  if (!result) {
    return res.status(401).json({ message: "Credenciales inválidas" });
  }

  return res.json(result);
});

authRouter.get("/me", authenticate, async (req, res) => {
  const user = await getUserById(req.user!.id);
  if (!user) {
    return res.status(404).json({ message: "Usuario no encontrado" });
  }

  return res.json(user);
});
