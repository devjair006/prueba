import type { UserRole } from "@prisma/client";
import type { NextFunction, Request, Response } from "express";

export function authorize(...allowed: UserRole[]) {
  return (req: Request, res: Response, next: NextFunction) => {
    const role = req.user?.role;
    if (!role) {
      return res.status(401).json({ message: "No autenticado" });
    }

    if (!allowed.includes(role)) {
      return res.status(403).json({ message: "No autorizado" });
    }

    return next();
  };
}
