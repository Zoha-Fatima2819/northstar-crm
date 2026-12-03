import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    include: ["test/**/*.test.ts"],
    env: {
      NODE_ENV: "test",
      LOG_LEVEL: "silent",
      RUN_MIGRATIONS: "false",
      COOKIE_SECURE: "false",
      SESSION_SECRET: "test-session-secret-not-for-production",
      SIGNUP_CODE: "test-invite-code",
      DATABASE_URL:
        process.env.DATABASE_URL ??
        "postgres://crm:crm@localhost:5432/crm_test",
    },
    reporters: ["default"],
    fileParallelism: false,
    coverage: {
      provider: "v8",
      reporter: ["text", "lcov"],
      include: ["src/**/*.ts"],
    },
  },
});
