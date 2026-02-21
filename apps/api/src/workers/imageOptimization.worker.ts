import { createRequire } from "node:module";
import fs from "node:fs";
import path from "node:path";
import { env } from "../config/env.js";
import { getQueueRedisConnection } from "../infra/redis.js";
import { IMAGE_OPTIMIZATION_QUEUE, type ImageOptimizationJob } from "../modules/uploads/image-optimization.queue.js";

const require = createRequire(import.meta.url);

type WorkerCtor = new (
  queueName: string,
  processor: (job: { id?: string; data: ImageOptimizationJob }) => Promise<unknown>,
  options: { connection: unknown; concurrency: number }
) => {
  on: (event: string, listener: (...args: any[]) => void) => void;
  close: () => Promise<void>;
};

let WorkerClass: WorkerCtor;
let sharp: any;

try {
  WorkerClass = require("bullmq").Worker as WorkerCtor;
  sharp = require("sharp");
} catch {
  console.error(
    "Missing dependencies for worker. Install with: npm install -w apps/api bullmq ioredis sharp"
  );
  process.exit(1);
}

if (!env.REDIS_URL) {
  throw new Error("REDIS_URL is required to run image optimization worker");
}

const connection = getQueueRedisConnection();
if (!connection) {
  throw new Error("Redis connection unavailable");
}

const uploadPath = path.resolve(process.cwd(), "apps/api/uploads");

const worker = new WorkerClass(
  IMAGE_OPTIMIZATION_QUEUE,
  async (job: { id?: string; data: ImageOptimizationJob }) => {
    const sourcePath = path.join(uploadPath, job.data.storedFileName);

    if (!fs.existsSync(sourcePath)) {
      return {
        skipped: true,
        reason: "source-not-found"
      };
    }

    const outputFileName = `${job.data.storedFileName}.webp`;
    const outputPath = path.join(uploadPath, outputFileName);

    await sharp(sourcePath)
      .rotate()
      .resize({
        width: 1920,
        withoutEnlargement: true
      })
      .webp({ quality: 82 })
      .toFile(outputPath);

    return {
      skipped: false,
      outputFileName
    };
  },
  {
    connection,
    concurrency: 3
  }
);

worker.on("ready", () => {
  console.log("Image optimization worker ready");
});

worker.on("completed", (job: { id?: string }) => {
  console.log(`Image optimization completed for job ${job.id}`);
});

worker.on("failed", (job: { id?: string } | undefined, error: Error) => {
  console.error(`Image optimization failed for job ${job?.id}`, error.message);
});

async function shutdown() {
  await worker.close();
  process.exit(0);
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
