import { env } from "../config/env.js";
import { getRedisClient } from "./redis.js";

export function buildCacheKey(namespace: string, parts: Array<string | number | null | undefined>) {
  const serialized = parts
    .map((part) => (part === null || part === undefined ? "-" : String(part)))
    .join(":");

  return `${namespace}:${serialized}`;
}

export async function getCachedJson<T>(key: string): Promise<T | null> {
  const redis = getRedisClient();
  if (!redis) {
    return null;
  }

  const raw = await redis.get(key);
  if (!raw) {
    return null;
  }

  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

export async function setCachedJson(key: string, value: unknown, ttlSeconds = env.CACHE_TTL_SECONDS) {
  const redis = getRedisClient();
  if (!redis) {
    return;
  }

  await redis.set(key, JSON.stringify(value), "EX", ttlSeconds);
}

export async function invalidateByPrefix(prefix: string) {
  const redis = getRedisClient();
  if (!redis) {
    return;
  }

  const keys = await redis.keys(`${prefix}*`);
  if (!keys.length) {
    return;
  }

  await redis.del(keys);
}
