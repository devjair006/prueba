import { createRequire } from "node:module";
import { env } from "../config/env.js";

type RedisClientLike = {
  on: (event: string, listener: (...args: unknown[]) => void) => void;
  quit: () => Promise<unknown>;
  get: (key: string) => Promise<string | null>;
  set: (key: string, value: string, mode?: string, duration?: number) => Promise<unknown>;
  keys: (pattern: string) => Promise<string[]>;
  del: (keys: string[]) => Promise<unknown>;
};

type RedisCtor = new (
  url: string,
  options: { maxRetriesPerRequest: null; enableReadyCheck: false }
) => RedisClientLike;

let loadedCtor: RedisCtor | null | undefined;
let sharedRedis: RedisClientLike | null | undefined;
let queueRedis: RedisClientLike | null | undefined;

function getRedisCtor(): RedisCtor | null {
  if (loadedCtor !== undefined) {
    return loadedCtor;
  }

  try {
    const require = createRequire(import.meta.url);
    const module = require("ioredis");
    loadedCtor = (module.default ?? module) as RedisCtor;
  } catch {
    loadedCtor = null;
    console.warn("[infra] Redis disabled: install 'ioredis' to enable cache/queues.");
  }

  return loadedCtor;
}

function createRedisClient() {
  if (!env.REDIS_URL) {
    return null;
  }

  const Ctor = getRedisCtor();
  if (!Ctor) {
    return null;
  }

  const client = new Ctor(env.REDIS_URL, {
    maxRetriesPerRequest: null,
    enableReadyCheck: false
  });

  client.on("error", (error: unknown) => {
    console.error("Redis connection error", error instanceof Error ? error.message : String(error));
  });

  return client;
}

export function getRedisClient() {
  if (sharedRedis !== undefined) {
    return sharedRedis;
  }

  sharedRedis = createRedisClient();
  return sharedRedis;
}

export function getQueueRedisConnection() {
  if (queueRedis !== undefined) {
    return queueRedis;
  }

  queueRedis = createRedisClient();
  return queueRedis;
}

export function isRedisEnabled() {
  return Boolean(env.REDIS_URL);
}

export async function closeRedisConnections() {
  await Promise.all([
    sharedRedis?.quit().catch(() => undefined),
    queueRedis?.quit().catch(() => undefined)
  ]);
}
