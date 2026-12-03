import "dotenv/config";
import { z } from "zod";

const envSchema = z.object({
  NODE_ENV: z
    .enum(["development", "test", "production"])
    .default("development"),
  PORT: z.coerce.number().int().positive().max(65535).default(3000),
  HOST: z.string().min(1).default("0.0.0.0"),
  LOG_LEVEL: z
    .enum(["fatal", "error", "warn", "info", "debug", "trace", "silent"])
    .default("info"),
  CORS_ORIGIN: z.string().default("http://localhost:5173"),
  APP_VERSION: z.string().default("1.0.0"),

  // Database
  DATABASE_URL: z
    .string()
    .min(1)
    .default("postgres://crm:crm@localhost:5432/crm"),
  RUN_MIGRATIONS: z
    .enum(["true", "false"])
    .default("true")
    .transform((value) => value === "true"),

  // Authentication
  SESSION_SECRET: z
    .string()
    .min(16)
    .default("dev-only-session-secret-change-me"),
  SESSION_TTL_DAYS: z.coerce.number().int().positive().max(365).default(30),
  COOKIE_NAME: z.string().min(1).default("crm_session"),
  COOKIE_SECURE: z
    .enum(["true", "false"])
    .default("false")
    .transform((value) => value === "true"),
  SIGNUP_CODE: z.string().optional(),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error(
    "Invalid environment configuration:",
    parsed.error.flatten().fieldErrors,
  );
  process.exit(1);
}

export const env = parsed.data;

if (
  env.NODE_ENV === "production" &&
  env.SESSION_SECRET === "dev-only-session-secret-change-me"
) {
  console.error(
    "SESSION_SECRET must be set to a strong random value in production.",
  );
  process.exit(1);
}

export function parseCorsOrigins(value: string): string[] | boolean {
  const origins = value
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);

  if (origins.length === 0 || origins.includes("*")) {
    return true;
  }

  return origins;
}
