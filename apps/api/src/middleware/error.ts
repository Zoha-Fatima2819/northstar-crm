import type { NextFunction, Request, Response } from "express";
import type { ErrorResponse } from "@fullstack/shared";
import { logger } from "../logger.js";

function getRequestId(res: Response): string | undefined {
  return typeof res.locals.requestId === "string"
    ? res.locals.requestId
    : undefined;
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
  _next: NextFunction,
): void {
  const requestId = getRequestId(res);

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
