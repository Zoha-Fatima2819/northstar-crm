import { Router } from "express";
import rateLimit from "express-rate-limit";
import type {
  SessionUser,
  SetupInfo,
} from "@fullstack/shared";
import { env } from "../config.js";
import { withTransaction } from "../db/pool.js";
import { clearSessionCookie, setSessionCookie } from "../lib/cookies.js";
import { HttpError } from "../lib/http-error.js";
import { hashPassword, safeEqual, verifyPassword } from "../lib/password.js";
import { validate } from "../lib/validate.js";
import { requireAuth } from "../middleware/auth.js";
import {
  changePasswordSchema,
  loginSchema,
  profileSchema,
  registerSchema,
} from "../schemas.js";
import {
  createSession,
  deleteOtherSessions,
  deleteSession,
  findSessionUser,
} from "../services/sessions.js";
import {
  countUsers,
  getPasswordHash,
  getUserByEmail,
  toSessionUser,
  updateUserName,
  updateUserPassword,
} from "../repositories/users.js";

const REGISTER_LOCK_ID = 918_273_645;

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  skipSuccessfulRequests: true,
  message: { error: "Too many attempts. Please try again later." },
});

export const authRouter = Router();

authRouter.get("/setup", async (_req, res) => {
  const total = await countUsers();
  const body: SetupInfo = { needsSetup: total === 0 };
  res.json(body);
});

authRouter.post("/register", authLimiter, async (req, res) => {
  const input = validate(registerSchema, req.body);

  const user = await withTransaction(async (client) => {
    await client.query("select pg_advisory_xact_lock($1)", [REGISTER_LOCK_ID]);

    const countResult = await client.query<{ count: string }>(
      "select count(*)::text as count from users",
    );
    const isFirstUser = Number(countResult.rows[0]?.count ?? 0) === 0;

    if (!isFirstUser) {
      if (!env.SIGNUP_CODE) {
        throw new HttpError(
          403,
          "Registration is closed. Ask an administrator to create your account.",
        );
      }

      if (!input.inviteCode || !safeEqual(input.inviteCode, env.SIGNUP_CODE)) {
        throw new HttpError(403, "Invalid invite code");
      }
    }

    const duplicate = await client.query(
      "select 1 from users where lower(email) = lower($1)",
      [input.email],
    );

    if (duplicate.rowCount) {
      throw new HttpError(409, "An account with this email already exists");
    }

    const passwordHash = await hashPassword(input.password);
    const inserted = await client.query<{ id: string }>(
      `insert into users (name, email, password_hash, role)
       values ($1, $2, $3, $4)
       returning id`,
      [input.name, input.email, passwordHash, isFirstUser ? "admin" : "member"],
    );

    return {
      id: inserted.rows[0]!.id,
      name: input.name,
      email: input.email,
      role: isFirstUser ? ("admin" as const) : ("member" as const),
    };
  });

  const { token } = await createSession(user.id);
  setSessionCookie(res, token);

  res.status(201).json({ user });
});

authRouter.post("/login", authLimiter, async (req, res) => {
  const input = validate(loginSchema, req.body);
  const user = await getUserByEmail(input.email);

  if (!user || !(await verifyPassword(input.password, user.passwordHash))) {
    throw new HttpError(401, "Invalid email or password");
  }

  if (!user.isActive) {
    throw new HttpError(403, "This account has been disabled");
  }

  const { token } = await createSession(user.id);
  setSessionCookie(res, token);

  const sessionUser: SessionUser = toSessionUser(user);
  res.json({ user: sessionUser });
});

authRouter.post("/logout", async (req, res) => {
  const token = req.cookies?.[env.COOKIE_NAME] as string | undefined;

  if (token) {
    await deleteSession(token);
  }

  clearSessionCookie(res);
  res.status(204).end();
});

authRouter.get("/me", requireAuth, async (req, res) => {
  const token = req.cookies?.[env.COOKIE_NAME] as string;
  const user = await findSessionUser(token);

  if (!user) {
    throw new HttpError(401, "Authentication required");
  }

  res.json({ user });
});

authRouter.put("/profile", requireAuth, async (req, res) => {
  const input = validate(profileSchema, req.body);
  const updated = await updateUserName(req.user!.id, input.name);

  if (!updated) {
    throw new HttpError(404, "User not found");
  }

  res.json({ user: toSessionUser(updated) });
});

authRouter.post("/change-password", requireAuth, async (req, res) => {
  const input = validate(changePasswordSchema, req.body);
  const currentHash = await getPasswordHash(req.user!.id);

  if (
    !currentHash ||
    !(await verifyPassword(input.currentPassword, currentHash))
  ) {
    throw new HttpError(401, "Current password is incorrect");
  }

  await updateUserPassword(req.user!.id, await hashPassword(input.newPassword));

  const token = req.cookies?.[env.COOKIE_NAME] as string | undefined;
  if (token) {
    await deleteOtherSessions(req.user!.id, token);
  }

  res.json({ ok: true });
});
