import compression from "compression";
import cookieParser from "cookie-parser";
import cors from "cors";
import express, { type Express } from "express";
import helmet from "helmet";
import { API_PREFIX } from "@fullstack/shared";
import { env, parseCorsOrigins } from "./config.js";
import { attachUser } from "./middleware/auth.js";
import { errorHandler, notFoundHandler } from "./middleware/error.js";
import { requestContext } from "./middleware/request-context.js";
import { activitiesRouter } from "./routes/activities.js";
import { authRouter } from "./routes/auth.js";
import { companiesRouter } from "./routes/companies.js";
import { contactsRouter } from "./routes/contacts.js";
import { dashboardRouter } from "./routes/dashboard.js";
import { dealsRouter } from "./routes/deals.js";
import { healthRouter } from "./routes/health.js";
import { helloRouter } from "./routes/hello.js";
import { usersRouter } from "./routes/users.js";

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
      credentials: true,
    }),
  );
  app.use(compression());
  app.use(express.json({ limit: "1mb" }));
  app.use(cookieParser());
  app.use(attachUser);

  // Convenience alias used by container orchestrators and load balancers.
  app.get("/healthz", (_req, res) => {
    res.redirect(308, `${API_PREFIX}/health`);
  });

  app.use(`${API_PREFIX}/health`, healthRouter);
  app.use(`${API_PREFIX}/hello`, helloRouter);
  app.use(`${API_PREFIX}/auth`, authRouter);
  app.use(`${API_PREFIX}/dashboard`, dashboardRouter);
  app.use(`${API_PREFIX}/companies`, companiesRouter);
  app.use(`${API_PREFIX}/contacts`, contactsRouter);
  app.use(`${API_PREFIX}/deals`, dealsRouter);
  app.use(`${API_PREFIX}/activities`, activitiesRouter);
  app.use(`${API_PREFIX}/users`, usersRouter);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
