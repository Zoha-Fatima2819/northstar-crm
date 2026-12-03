import type { NextFunction, Request, Response } from "express";
import { env } from "../config.js";
import { HttpError } from "../lib/http-error.js";
import { findSessionUser } from "../services/sessions.js";

/**
 * Populates req.user from the session cookie when present. Never rejects:
 * public routes can still run while protected routes use requireAuth.
 */
export async function attachUser(
  req: Request,
  _res: Response,
  next: NextFunction,
): Promise<void> {
  const token = req.cookies?.[env.COOKIE_NAME] as string | undefined;

  if (token) {
    const user = await findSessionUser(token);
    if (user) {
      req.user = user;
    }
  }

  next();
}

export function requireAuth(
  req: Request,
  _res: Response,
  next: NextFunction,
): void {
  if (!req.user) {
    throw new HttpError(401, "Authentication required");
  }

  next();
}

export function requireAdmin(
  req: Request,
  _res: Response,
  next: NextFunction,
): void {
  if (!req.user) {
    throw new HttpError(401, "Authentication required");
  }

  if (req.user.role !== "admin") {
    throw new HttpError(403, "Administrator access required");
  }

  next();
}
