import type { SessionUser } from "@fullstack/shared";

declare global {
  namespace Express {
    interface Request {
      user?: SessionUser;
    }
  }
}

export {};
