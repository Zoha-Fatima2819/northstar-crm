import { API_PREFIX, type ErrorResponse } from "@fullstack/shared";

export class ApiError extends Error {
  readonly status: number;
  readonly details?: Record<string, string[]>;

  constructor(
    message: string,
    status: number,
    details?: Record<string, string[]>,
  ) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.details = details;
  }
}

export async function apiRequest<T>(
  path: string,
  init: RequestInit = {},
): Promise<T> {
  const headers = new Headers(init.headers);

  if (init.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  const response = await fetch(`${API_PREFIX}${path}`, {
    credentials: "include",
    ...init,
    headers,
  });

  if (response.status === 204) {
    return undefined as T;
  }

  const text = await response.text();
  let body: unknown;

  if (text) {
    try {
      body = JSON.parse(text) as unknown;
    } catch {
      body = text;
    }
  }

  if (!response.ok) {
    const errorBody = (body ?? {}) as Partial<ErrorResponse>;
    throw new ApiError(
      errorBody.error ?? `Request failed with status ${response.status}`,
      response.status,
      errorBody.details,
    );
  }

  return body as T;
}

function jsonBody(payload: unknown): RequestInit {
  return { body: JSON.stringify(payload) };
}

export const api = {
  get<T>(path: string): Promise<T> {
    return apiRequest<T>(path);
  },
  post<T>(path: string, payload?: unknown): Promise<T> {
    return apiRequest<T>(path, { method: "POST", ...jsonBody(payload ?? {}) });
  },
  put<T>(path: string, payload: unknown): Promise<T> {
    return apiRequest<T>(path, { method: "PUT", ...jsonBody(payload) });
  },
  patch<T>(path: string, payload: unknown): Promise<T> {
    return apiRequest<T>(path, { method: "PATCH", ...jsonBody(payload) });
  },
  delete<T = void>(path: string): Promise<T> {
    return apiRequest<T>(path, { method: "DELETE" });
  },
};
