import { Router } from "express";
import { z } from "zod";
import { buildCacheKey, getCachedJson, setCachedJson } from "../../infra/cache.js";
import { authenticate } from "../../middleware/auth.js";
import { getMetricsOverview } from "./metrics.service.js";

const querySchema = z.object({
  from: z.string().datetime().optional(),
  to: z.string().datetime().optional()
});

export const metricsRouter = Router();

metricsRouter.use(authenticate);

metricsRouter.get("/metrics/overview", async (req, res) => {
  const parsed = querySchema.safeParse(req.query);
  if (!parsed.success) {
    return res.status(400).json({ message: "Query inválida", errors: parsed.error.flatten() });
  }

  const from = parsed.data.from ? new Date(parsed.data.from) : undefined;
  const to = parsed.data.to ? new Date(parsed.data.to) : undefined;
  const cacheKey = buildCacheKey("metrics:overview", [
    req.user!.id,
    req.user!.role,
    parsed.data.from,
    parsed.data.to
  ]);

  const cached = await getCachedJson<Awaited<ReturnType<typeof getMetricsOverview>>>(cacheKey);
  if (cached) {
    return res.json(cached);
  }

  const metrics = await getMetricsOverview(req.user!, from, to);
  await setCachedJson(cacheKey, metrics);
  return res.json(metrics);
});
