import { Router } from "express";
import type { HealthResponse } from "@fullstack/shared";
import { env } from "../config.js";

export const healthRouter = Router();

function buildHealthResponse(): HealthResponse {
  return {
    status: "ok",
    service: "api",
    version: env.APP_VERSION,
    uptime: Math.round(process.uptime()),
    timestamp: new Date().toISOString(),
  };
}

/** Liveness probe: the process is running and able to answer requests. */
healthRouter.get("/", (_req, res) => {
  res.status(200).json(buildHealthResponse());
});

/** Readiness probe: extend this with dependency checks (DB, cache, etc.). */
healthRouter.get("/ready", (_req, res) => {
  res.status(200).json(buildHealthResponse());
});
