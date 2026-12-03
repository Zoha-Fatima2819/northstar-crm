import compression from "compression";
import cors from "cors";
import express, { type Express } from "express";
import helmet from "helmet";
import { API_PREFIX } from "@fullstack/shared";
import { env, parseCorsOrigins } from "./config.js";
import { errorHandler, notFoundHandler } from "./middleware/error.js";
import { requestContext } from "./middleware/request-context.js";
import { healthRouter } from "./routes/health.js";
import { helloRouter } from "./routes/hello.js";

export function createApp(): Express {
  const app = express();

  app.disable("x-powered-by");
  app.set("trust proxy", 1);
  app.use(requestContext);
  app.use(
    helmet({
      contentSecurityPolicy: env.NODE_ENV === "production" ? undefined : false,
    }),
  );
  app.use(
    cors({
      origin: parseCorsOrigins(env.CORS_ORIGIN),
    }),
  );
  app.use(compression());
  app.use(express.json({ limit: "1mb" }));

  // Convenience alias used by container orchestrators and load balancers.
  app.get("/healthz", (_req, res) => {
    res.redirect(308, `${API_PREFIX}/health`);
  });

  app.use(`${API_PREFIX}/health`, healthRouter);
  app.use(`${API_PREFIX}/hello`, helloRouter);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
