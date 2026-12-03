import { createApp } from "./app.js";
import { env } from "./config.js";
import { runMigrations } from "./db/migrate.js";
import { pool } from "./db/pool.js";
import { logger } from "./logger.js";

async function main(): Promise<void> {
  if (env.RUN_MIGRATIONS) {
    await runMigrations();
  }

  const app = createApp();

  const server = app.listen(env.PORT, env.HOST, () => {
    logger.info(
      {
        port: env.PORT,
        host: env.HOST,
        env: env.NODE_ENV,
        version: env.APP_VERSION,
      },
      "API server started",
    );
  });

  let shuttingDown = false;

  function shutdown(signal: string): void {
    if (shuttingDown) {
      return;
    }

    shuttingDown = true;
    logger.info({ signal }, "shutdown signal received");

    const forceExit = setTimeout(() => {
      logger.error("graceful shutdown timed out, forcing exit");
      process.exit(1);
    }, 10_000);
    forceExit.unref();

    server.close((error) => {
      clearTimeout(forceExit);

      void pool.end().finally(() => {
        if (error) {
          logger.error({ err: error }, "error while closing HTTP server");
          process.exit(1);
        }

        logger.info("HTTP server closed");
        process.exit(0);
      });
    });
  }

  process.on("SIGINT", () => shutdown("SIGINT"));
  process.on("SIGTERM", () => shutdown("SIGTERM"));

  process.on("unhandledRejection", (reason) => {
    logger.error({ reason }, "unhandled promise rejection");
  });

  process.on("uncaughtException", (error) => {
    logger.error({ err: error }, "uncaught exception");
    shutdown("uncaughtException");
  });
}

main().catch((error) => {
  logger.error({ err: error }, "failed to start API");
  process.exit(1);
});
