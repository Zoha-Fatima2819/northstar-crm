import { createHash, randomBytes } from "node:crypto";
import type { SessionUser } from "@fullstack/shared";
import { env } from "../config.js";
import { query } from "../db/pool.js";

export interface CreatedSession {
  token: string;
  expiresAt: Date;
}

interface SessionRow {
  id: string;
  name: string;
  email: string;
  role: SessionUser["role"];
  is_active: boolean;
}

function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export function sessionTtlMs(): number {
  return env.SESSION_TTL_DAYS * 24 * 60 * 60 * 1000;
}

export async function createSession(userId: string): Promise<CreatedSession> {
  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + sessionTtlMs());

  // Opportunistic cleanup keeps the sessions table small.
  await query("delete from sessions where expires_at < now()");
  await query(
    `insert into sessions (token_hash, user_id, expires_at)
     values ($1, $2, $3)`,
    [hashToken(token), userId, expiresAt],
  );

  return { token, expiresAt };
}

export async function findSessionUser(
  token: string,
): Promise<SessionUser | null> {
  const result = await query<SessionRow>(
    `select u.id, u.name, u.email, u.role, u.is_active
       from sessions s
       join users u on u.id = s.user_id
      where s.token_hash = $1
        and s.expires_at > now()`,
    [hashToken(token)],
  );

  const row = result.rows[0];

  if (!row || !row.is_active) {
    if (row) {
      await deleteSession(token);
    }
    return null;
  }

  return {
    id: row.id,
    name: row.name,
    email: row.email,
    role: row.role,
  };
}

export async function deleteSession(token: string): Promise<void> {
  await query("delete from sessions where token_hash = $1", [hashToken(token)]);
}

export async function deleteOtherSessions(
  userId: string,
  keepToken: string,
): Promise<void> {
  await query(
    "delete from sessions where user_id = $1 and token_hash <> $2",
    [userId, hashToken(keepToken)],
  );
}

export async function deleteAllSessions(userId: string): Promise<void> {
  await query("delete from sessions where user_id = $1", [userId]);
}
