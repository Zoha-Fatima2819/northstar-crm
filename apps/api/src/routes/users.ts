import { Router } from "express";
import { HttpError } from "../lib/http-error.js";
import { hashPassword } from "../lib/password.js";
import { validate } from "../lib/validate.js";
import { requireAdmin, requireAuth } from "../middleware/auth.js";
import {
  createUserSchema,
  idParamSchema,
  updateUserSchema,
} from "../schemas.js";
import { deleteAllSessions } from "../services/sessions.js";
import {
  countActiveAdmins,
  createUser,
  getUserById,
  listUsers,
  updateUser,
} from "../repositories/users.js";

export const usersRouter = Router();

usersRouter.get("/", requireAuth, async (_req, res) => {
  const users = await listUsers();
  res.json({ users });
});

usersRouter.post("/", requireAdmin, async (req, res) => {
  const input = validate(createUserSchema, req.body);
  const user = await createUser({
    name: input.name,
    email: input.email,
    passwordHash: await hashPassword(input.password),
    role: input.role,
  });

  res.status(201).json({ user });
});

usersRouter.patch("/:id", requireAdmin, async (req, res) => {
  const { id } = validate(idParamSchema, req.params);
  const input = validate(updateUserSchema, req.body);
  const target = await getUserById(id);

  if (!target) {
    throw new HttpError(404, "User not found");
  }

  if (target.id === req.user!.id && input.isActive === false) {
    throw new HttpError(400, "You cannot disable your own account");
  }

  const nextRole = input.role ?? target.role;
  const nextActive = input.isActive ?? target.isActive;
  const removesActiveAdmin =
    target.role === "admin" &&
    target.isActive &&
    (nextRole !== "admin" || !nextActive);

  if (removesActiveAdmin && (await countActiveAdmins()) <= 1) {
    throw new HttpError(
      400,
      "At least one active administrator is required",
    );
  }

  const user = await updateUser(id, {
    role: input.role,
    isActive: input.isActive,
    passwordHash: input.password
      ? await hashPassword(input.password)
      : undefined,
  });

  if (!user) {
    throw new HttpError(404, "User not found");
  }

  if (input.isActive === false || input.password) {
    await deleteAllSessions(id);
  }

  res.json({ user });
});
