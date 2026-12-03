import type { SessionUser, User, UserRole } from "@fullstack/shared";
import { query } from "../db/pool.js";

interface UserRow {
  id: string;
  name: string;
  email: string;
  password_hash: string;
  role: UserRole;
  is_active: boolean;
  created_at: Date;
}

export interface CreateUserInput {
  name: string;
  email: string;
  passwordHash: string;
  role: UserRole;
}

export interface UpdateUserInput {
  name?: string;
  passwordHash?: string;
  role?: UserRole;
  isActive?: boolean;
}

const userSelect = `
  select id, name, email, password_hash, role, is_active, created_at
    from users
`;

function mapUser(row: UserRow): User {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    role: row.role,
    isActive: row.is_active,
    createdAt: new Date(row.created_at).toISOString(),
  };
}

export function toSessionUser(user: User): SessionUser {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
  };
}

export async function listUsers(): Promise<User[]> {
  const result = await query<UserRow>(
    `${userSelect} order by lower(name) asc`,
  );
  return result.rows.map(mapUser);
}

export async function getUserById(id: string): Promise<User | null> {
  const result = await query<UserRow>(`${userSelect} where id = $1`, [id]);
  const row = result.rows[0];
  return row ? mapUser(row) : null;
}

export async function getUserByEmail(
  email: string,
): Promise<(User & { passwordHash: string }) | null> {
  const result = await query<UserRow>(
    `${userSelect} where lower(email) = lower($1)`,
    [email],
  );
  const row = result.rows[0];

  if (!row) {
    return null;
  }

  return { ...mapUser(row), passwordHash: row.password_hash };
}

export async function countUsers(): Promise<number> {
  const result = await query<{ count: string }>(
    "select count(*)::text as count from users",
  );
  return Number(result.rows[0]?.count ?? 0);
}

export async function countActiveAdmins(): Promise<number> {
  const result = await query<{ count: string }>(
    "select count(*)::text as count from users where role = 'admin' and is_active",
  );
  return Number(result.rows[0]?.count ?? 0);
}

export async function createUser(input: CreateUserInput): Promise<User> {
  const result = await query<{ id: string }>(
    `insert into users (name, email, password_hash, role)
     values ($1, $2, $3, $4)
     returning id`,
    [input.name, input.email, input.passwordHash, input.role],
  );

  const created = await getUserById(result.rows[0]!.id);
  if (!created) {
    throw new Error("User could not be loaded after creation");
  }
  return created;
}

export async function updateUser(
  id: string,
  input: UpdateUserInput,
): Promise<User | null> {
  const existing = await query<UserRow>(`${userSelect} where id = $1`, [id]);
  const current = existing.rows[0];

  if (!current) {
    return null;
  }

  const result = await query(
    `update users
        set name = $2,
            password_hash = $3,
            role = $4,
            is_active = $5
      where id = $1`,
    [
      id,
      input.name ?? current.name,
      input.passwordHash ?? current.password_hash,
      input.role ?? current.role,
      input.isActive ?? current.is_active,
    ],
  );

  if (!result.rowCount) {
    return null;
  }

  return getUserById(id);
}

export async function updateUserName(
  id: string,
  name: string,
): Promise<User | null> {
  const result = await query("update users set name = $2 where id = $1", [
    id,
    name,
  ]);

  if (!result.rowCount) {
    return null;
  }

  return getUserById(id);
}

export async function updateUserPassword(
  id: string,
  passwordHash: string,
): Promise<void> {
  await query("update users set password_hash = $2 where id = $1", [
    id,
    passwordHash,
  ]);
}

export async function getPasswordHash(id: string): Promise<string | null> {
  const result = await query<{ password_hash: string }>(
    "select password_hash from users where id = $1",
    [id],
  );
  return result.rows[0]?.password_hash ?? null;
}
