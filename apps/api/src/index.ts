import { createServer } from "node:http";
import { env } from "./config/env.js";
import { prisma } from "./config/prisma.js";
import { closeRedisConnections } from "./infra/redis.js";
import { initSocketServer } from "./realtime/socket.js";
import { buildApp } from "./app.js";

const app = buildApp();
const httpServer = createServer(app);
initSocketServer(httpServer);

const server = httpServer.listen(env.PORT, () => {
  console.log(`API running on http://localhost:${env.PORT}`);
});

async function shutdown() {
  console.log("Shutting down API...");
  server.close(async () => {
    await closeRedisConnections();
    await prisma.$disconnect();
    process.exit(0);
  });
}

process.on("SIGTERM", shutdown);
process.on("SIGINT", shutdown);
