import { Router } from "express";
import type { HealthResponse } from "@fullstack/shared";
import { env } from "../config.js";
import { query } from "../db/pool.js";
import { logger } from "../logger.js";

export const healthRouter = Router();

function buildHealthResponse(
  status: HealthResponse["status"],
): HealthResponse {
  return {
    status,
    service: "api",
    version: env.APP_VERSION,
    uptime: Math.round(process.uptime()),
    timestamp: new Date().toISOString(),
  };
}

/** Liveness probe: the process is running and able to answer requests. */
healthRouter.get("/", (_req, res) => {
  res.status(200).json(buildHealthResponse("ok"));
});

/** Readiness probe: verifies the database connection. */
healthRouter.get("/ready", async (_req, res) => {
  try {
    await query("select 1");
    res.status(200).json(buildHealthResponse("ok"));
  } catch (error) {
    logger.error({ err: error }, "readiness check failed");
    res.status(503).json(buildHealthResponse("degraded"));
  }
});
