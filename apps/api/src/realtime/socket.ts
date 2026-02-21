import type { Server as HttpServer } from "node:http";
import { createRequire } from "node:module";
import { env } from "../config/env.js";
import { verifyToken } from "../utils/jwt.js";

type SocketUser = {
  id: string;
  role: string;
  clientId: string | null;
};

type SocketServerLike = {
  use: (fn: (socket: any, next: NextFn) => void) => void;
  on: (event: string, fn: (socket: any) => void) => void;
  to: (room: string) => { emit: (event: string, payload: unknown) => void };
};

type SocketServerCtor = new (
  server: HttpServer,
  options: {
    cors: {
      origin: string[];
      credentials: boolean;
    };
  }
) => SocketServerLike;

let io: SocketServerLike | null = null;
let loadedSocketCtor: SocketServerCtor | null | undefined;
type NextFn = (error?: Error) => void;

function getSocketServerCtor(): SocketServerCtor | null {
  if (loadedSocketCtor !== undefined) {
    return loadedSocketCtor;
  }

  try {
    const require = createRequire(import.meta.url);
    const module = require("socket.io");
    loadedSocketCtor = module.Server as SocketServerCtor;
  } catch {
    loadedSocketCtor = null;
    console.warn("[realtime] Socket.io disabled: install 'socket.io' to enable realtime.");
  }

  return loadedSocketCtor;
}

function parseAuthToken(rawAuth: unknown) {
  if (!rawAuth || typeof rawAuth !== "string") {
    return null;
  }

  if (rawAuth.startsWith("Bearer ")) {
    return rawAuth.slice(7);
  }

  return rawAuth;
}

export function initSocketServer(server: HttpServer) {
  const SocketCtor = getSocketServerCtor();
  if (!SocketCtor) {
    io = null;
    return null;
  }

  io = new SocketCtor(server, {
    cors: {
      origin: [env.CLIENT_APP_URL],
      credentials: true
    }
  });

  io.use((socket: any, next: NextFn) => {
    const authToken = parseAuthToken(socket.handshake.auth?.token);
    const headerToken = parseAuthToken(socket.handshake.headers.authorization);
    const token = authToken ?? headerToken;

    if (!token) {
      return next(new Error("Unauthorized socket connection"));
    }

    try {
      const payload = verifyToken(token);
      socket.data.user = {
        id: payload.sub,
        role: payload.role,
        clientId: payload.clientId
      } satisfies SocketUser;
      return next();
    } catch {
      return next(new Error("Unauthorized socket connection"));
    }
  });

  io.on("connection", (socket: any) => {
    const user = socket.data.user as SocketUser;

    socket.join(`user:${user.id}`);

    if (user.clientId) {
      socket.join(`client:${user.clientId}`);
    }

    socket.on("project:subscribe", (projectId: string) => {
      if (typeof projectId === "string" && projectId.length > 10) {
        socket.join(`project:${projectId}`);
      }
    });

    socket.on("project:unsubscribe", (projectId: string) => {
      if (typeof projectId === "string" && projectId.length > 10) {
        socket.leave(`project:${projectId}`);
      }
    });
  });

  return io;
}

export function emitToUser(userId: string, event: string, payload: unknown) {
  io?.to(`user:${userId}`).emit(event, payload);
}

export function emitToUsers(userIds: string[], event: string, payload: unknown) {
  for (const userId of userIds) {
    emitToUser(userId, event, payload);
  }
}

export function emitToProject(projectId: string, event: string, payload: unknown) {
  io?.to(`project:${projectId}`).emit(event, payload);
}

export function emitToClient(clientId: string, event: string, payload: unknown) {
  io?.to(`client:${clientId}`).emit(event, payload);
}
