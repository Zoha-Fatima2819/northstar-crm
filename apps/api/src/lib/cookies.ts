import type { Response } from "express";
import { env } from "../config.js";
import { sessionTtlMs } from "../services/sessions.js";

const baseOptions = {
  httpOnly: true,
  sameSite: "lax" as const,
  secure: env.COOKIE_SECURE,
  path: "/",
};

export function setSessionCookie(res: Response, token: string): void {
  res.cookie(env.COOKIE_NAME, token, {
    ...baseOptions,
    maxAge: sessionTtlMs(),
  });
}

export function clearSessionCookie(res: Response): void {
  res.clearCookie(env.COOKIE_NAME, baseOptions);
}
