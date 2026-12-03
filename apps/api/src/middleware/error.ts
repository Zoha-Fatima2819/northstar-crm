import type { NextFunction, Request, Response } from "express";
import { ZodError } from "zod";
import type { ErrorResponse } from "@fullstack/shared";
import { HttpError } from "../lib/http-error.js";
import { zodFieldErrors } from "../lib/validate.js";
import { logger } from "../logger.js";

function getRequestId(res: Response): string | undefined {
  return typeof res.locals.requestId === "string"
    ? res.locals.requestId
    : undefined;
}

function pgErrorCode(error: unknown): string | undefined {
  if (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    typeof (error as { code?: unknown }).code === "string"
  ) {
    return (error as { code: string }).code;
  }
  return undefined;
}

export function notFoundHandler(req: Request, res: Response): void {
  const body: ErrorResponse = {
    error: "Not found",
    path: req.originalUrl,
    requestId: getRequestId(res),
  };

  res.status(404).json(body);
}

export function errorHandler(
  error: unknown,
  req: Request,
  res: Response,
  next: NextFunction,
): void {
  if (res.headersSent) {
    next(error);
    return;
  }

  const requestId = getRequestId(res);

  if (error instanceof HttpError) {
    const body: ErrorResponse = {
      error: error.message,
      requestId,
      details: error.details,
    };
    res.status(error.status).json(body);
    return;
  }

  if (error instanceof ZodError) {
    const body: ErrorResponse = {
      error: "Validation failed",
      requestId,
      details: zodFieldErrors(error),
    };
    res.status(400).json(body);
    return;
  }

  const code = pgErrorCode(error);

  if (code === "23505") {
    res.status(409).json({
      error: "A record with these details already exists",
      requestId,
    } satisfies ErrorResponse);
    return;
  }

  if (code === "23503") {
    res.status(400).json({
      error: "A related record does not exist",
      requestId,
    } satisfies ErrorResponse);
    return;
  }

  if (code === "22P02") {
    res.status(400).json({
      error: "Invalid input value",
      requestId,
    } satisfies ErrorResponse);
    return;
  }

  logger.error(
    {
      err: error,
      requestId,
      method: req.method,
      path: req.originalUrl,
    },
    "unhandled request error",
  );

  const body: ErrorResponse = {
    error: "Internal server error",
    requestId,
  };

  res.status(500).json(body);
}
