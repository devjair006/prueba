import { createRequire } from "node:module";
import { env } from "../../config/env.js";
import { getQueueRedisConnection } from "../../infra/redis.js";

export const IMAGE_OPTIMIZATION_QUEUE = "image-optimization";

export type ImageOptimizationJob = {
  storedFileName: string;
};

type QueueLike<T> = {
  add: (name: string, data: T) => Promise<unknown>;
};

type QueueCtor = new (
  name: string,
  options: {
    connection: unknown;
    defaultJobOptions: {
      attempts: number;
      backoff: {
        type: "exponential";
        delay: number;
      };
      removeOnComplete: number;
      removeOnFail: number;
    };
  }
) => QueueLike<ImageOptimizationJob>;

let queueCtor: QueueCtor | null | undefined;
let queue: QueueLike<ImageOptimizationJob> | null | undefined;

function getQueueCtor() {
  if (queueCtor !== undefined) {
    return queueCtor;
  }

  try {
    const require = createRequire(import.meta.url);
    const module = require("bullmq");
    queueCtor = module.Queue as QueueCtor;
  } catch {
    queueCtor = null;
    console.warn("[queue] BullMQ disabled: install 'bullmq' to enable image optimization jobs.");
  }

  return queueCtor;
}

function getQueue() {
  if (queue !== undefined) {
    return queue;
  }

  const connection = getQueueRedisConnection();
  const QueueClass = getQueueCtor();
  if (!connection || !QueueClass) {
    queue = null;
    return queue;
  }

  queue = new QueueClass(IMAGE_OPTIMIZATION_QUEUE, {
    connection,
    defaultJobOptions: {
      attempts: 3,
      backoff: {
        type: "exponential",
        delay: 1500
      },
      removeOnComplete: 200,
      removeOnFail: 500
    }
  });

  return queue;
}

export async function queueImageOptimization(job: ImageOptimizationJob) {
  const activeQueue = getQueue();
  if (!activeQueue || !env.REDIS_URL) {
    return null;
  }

  return activeQueue.add("optimize", job);
}
