import cors from "cors";
import express from "express";
import helmet from "helmet";
import morgan from "morgan";
import path from "node:path";
import { env } from "./config/env.js";
import { errorHandler, notFound } from "./middleware/error.js";
import { approvalsRouter } from "./modules/approvals/approvals.routes.js";
import { authRouter } from "./modules/auth/auth.routes.js";
import { attachmentsRouter } from "./modules/attachments/attachments.routes.js";
import { commentsRouter } from "./modules/comments/comments.routes.js";
import { clientsRouter } from "./modules/clients/clients.routes.js";
import { evidencesRouter } from "./modules/evidences/evidences.routes.js";
import { labelsRouter } from "./modules/labels/labels.routes.js";
import { messagesRouter } from "./modules/messages/messages.routes.js";
import { metaRouter } from "./modules/meta/meta.routes.js";
import { metricsRouter } from "./modules/metrics/metrics.routes.js";
import { notificationsRouter } from "./modules/notifications/notifications.routes.js";
import { projectsRouter } from "./modules/projects/projects.routes.js";
import { rulesRouter } from "./modules/rules/rules.routes.js";
import { shareRouter } from "./modules/share/share.routes.js";
import { tasksRouter } from "./modules/tasks/tasks.routes.js";
import { uploadsRouter } from "./modules/uploads/uploads.routes.js";
import { usersRouter } from "./modules/users/users.routes.js";

export function buildApp() {
  const app = express();

  app.use(
    cors({
      origin: [env.CLIENT_APP_URL],
      credentials: true
    })
  );

  app.use(helmet());
  app.use(morgan("dev"));
  app.use(express.json({ limit: "20mb" }));
  app.use(express.urlencoded({ extended: true }));

  const uploadsPath = path.resolve(process.cwd(), "apps/api/uploads");
  app.use("/uploads", express.static(uploadsPath));

  app.get("/health", (_req, res) => {
    res.json({ status: "ok", timestamp: new Date().toISOString() });
  });

  app.use("/api/auth", authRouter);
  app.use("/api/projects", projectsRouter);
  app.use("/api", tasksRouter);
  app.use("/api", evidencesRouter);
  app.use("/api", messagesRouter);
  app.use("/api", commentsRouter);
  app.use("/api", clientsRouter);
  app.use("/api", usersRouter);
  app.use("/api", rulesRouter);
  app.use("/api", approvalsRouter);
  app.use("/api", shareRouter);
  app.use("/api", metricsRouter);
  app.use("/api", notificationsRouter);
  app.use("/api", uploadsRouter);
  app.use("/api", labelsRouter);
  app.use("/api", attachmentsRouter);
  app.use("/api", metaRouter);

  app.use(notFound);
  app.use(errorHandler);

  return app;
}
