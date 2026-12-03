import { render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { DEAL_STAGES } from "@fullstack/shared";
import App from "./App";

function jsonResponse(body: unknown, status = 200): Response {
  return {
    ok: status >= 200 && status < 300,
    status,
    text: async () => JSON.stringify(body),
    json: async () => body,
  } as Response;
}

const owner = {
  id: "11111111-1111-1111-1111-111111111111",
  name: "Jane Owner",
  email: "jane@acme.test",
  role: "admin" as const,
};

const dashboard = {
  totals: {
    companies: 0,
    contacts: 0,
    openDeals: 0,
    openPipelineValueCents: 0,
    activitiesDue: 0,
  },
  pipeline: DEAL_STAGES.map((stage) => ({
    stage,
    count: 0,
    valueCents: 0,
  })),
  recentDeals: [],
  upcomingActivities: [],
};

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("App", () => {
  it("asks for the owner account when no users exist", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL) => {
        const url = String(input);

        if (url.endsWith("/api/auth/me")) {
          return jsonResponse({ error: "Authentication required" }, 401);
        }

        if (url.endsWith("/api/auth/setup")) {
          return jsonResponse({ needsSetup: true });
        }

        throw new Error(`Unexpected request: ${url}`);
      }),
    );

    render(<App />);

    expect(
      await screen.findByText("Create the owner account"),
    ).toBeInTheDocument();
    expect(screen.getByText("Create workspace")).toBeInTheDocument();
  });

  it("shows the workspace for a signed-in user", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL) => {
        const url = String(input);

        if (url.endsWith("/api/auth/me")) {
          return jsonResponse({ user: owner });
        }

        if (url.endsWith("/api/dashboard")) {
          return jsonResponse({ dashboard });
        }

        throw new Error(`Unexpected request: ${url}`);
      }),
    );

    render(<App />);

    expect(
      await screen.findByRole("heading", { name: "Dashboard" }),
    ).toBeInTheDocument();
    expect(screen.getByText("Open pipeline")).toBeInTheDocument();
    expect(screen.getByText("Your workspace is empty")).toBeInTheDocument();
    expect(screen.getByText("Jane Owner")).toBeInTheDocument();
  });
});
