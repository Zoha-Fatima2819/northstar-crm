import { useCallback, useEffect, useState } from "react";
import { API_PREFIX, type HealthResponse } from "@fullstack/shared";

type HealthState =
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "success"; data: HealthResponse };

async function fetchHealth(signal?: AbortSignal): Promise<HealthResponse> {
  const response = await fetch(`${API_PREFIX}/health`, {
    headers: { Accept: "application/json" },
    signal,
  });

  if (!response.ok) {
    throw new Error(`API responded with status ${response.status}`);
  }

  return (await response.json()) as HealthResponse;
}

export default function App() {
  const [health, setHealth] = useState<HealthState>({ status: "loading" });

  const loadHealth = useCallback(async (signal?: AbortSignal) => {
    setHealth({ status: "loading" });

    try {
      const data = await fetchHealth(signal);
      setHealth({ status: "success", data });
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") {
        return;
      }

      setHealth({
        status: "error",
        message:
          error instanceof Error ? error.message : "Unknown error occurred",
      });
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    void loadHealth(controller.signal);

    return () => controller.abort();
  }, [loadHealth]);

  return (
    <main className="app">
      <header className="hero">
        <p className="eyebrow">Production base</p>
        <h1>Full-stack TypeScript</h1>
        <p className="subtitle">
          React + Vite on the front, Express on the back, wired for Docker and
          GitHub Actions.
        </p>
      </header>

      <section className="card" aria-live="polite">
        <div className="card-header">
          <h2>API status</h2>
          <button
            type="button"
            className="button"
            onClick={() => void loadHealth()}
            disabled={health.status === "loading"}
          >
            {health.status === "loading" ? "Checking…" : "Check again"}
          </button>
        </div>

        {health.status === "loading" && (
          <p className="status status-loading">Contacting the API…</p>
        )}

        {health.status === "error" && (
          <div className="status status-error">
            <p>Unable to reach the API.</p>
            <code>{health.message}</code>
          </div>
        )}

        {health.status === "success" && (
          <div className="status status-ok">
            <p className="headline">
              <span className="dot" aria-hidden="true" />
              API is healthy
            </p>
            <dl className="details">
              <div>
                <dt>Service</dt>
                <dd>{health.data.service}</dd>
              </div>
              <div>
                <dt>Version</dt>
                <dd>{health.data.version}</dd>
              </div>
              <div>
                <dt>Uptime</dt>
                <dd>{health.data.uptime}s</dd>
              </div>
              <div>
                <dt>Checked</dt>
                <dd>{new Date(health.data.timestamp).toLocaleString()}</dd>
              </div>
            </dl>
          </div>
        )}
      </section>

      <footer className="footer">
        <span>Health endpoint: <code>{API_PREFIX}/health</code></span>
      </footer>
    </main>
  );
}
