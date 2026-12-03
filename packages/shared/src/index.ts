/**
 * Shared contract types used by both the API and the web client.
 * Keep this package dependency-free so it can run in any environment.
 */

export const API_PREFIX = "/api" as const;

export type HealthStatus = "ok" | "degraded";

export interface HealthResponse {
  status: HealthStatus;
  service: string;
  version: string;
  uptime: number;
  timestamp: string;
}

export interface HelloResponse {
  message: string;
  timestamp: string;
}

export interface ErrorResponse {
  error: string;
  path?: string;
  requestId?: string;
}
