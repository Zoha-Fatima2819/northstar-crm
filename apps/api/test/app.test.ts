import request from "supertest";
import { describe, expect, it } from "vitest";
import { API_PREFIX } from "@fullstack/shared";
import { createApp } from "../src/app";

const app = createApp();

describe("API", () => {
  it("responds to the liveness probe", async () => {
    const response = await request(app).get(`${API_PREFIX}/health`);

    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({
      status: "ok",
      service: "api",
    });
    expect(response.body.timestamp).toEqual(expect.any(String));
    expect(response.headers["x-request-id"]).toEqual(expect.any(String));
  });

  it("responds to the readiness probe", async () => {
    const response = await request(app).get(`${API_PREFIX}/health/ready`);

    expect(response.status).toBe(200);
    expect(response.body.status).toBe("ok");
  });

  it("echoes the hello payload", async () => {
    const response = await request(app).get(`${API_PREFIX}/hello`);

    expect(response.status).toBe(200);
    expect(response.body.message).toContain("Hello");
  });

  it("honours an incoming request id", async () => {
    const response = await request(app)
      .get(`${API_PREFIX}/health`)
      .set("x-request-id", "test-request-id");

    expect(response.headers["x-request-id"]).toBe("test-request-id");
  });

  it("returns a structured 404 for unknown routes", async () => {
    const response = await request(app).get("/does-not-exist");

    expect(response.status).toBe(404);
    expect(response.body).toMatchObject({
      error: "Not found",
      path: "/does-not-exist",
    });
  });
});
