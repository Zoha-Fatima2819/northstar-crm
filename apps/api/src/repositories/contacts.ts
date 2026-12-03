import type { Contact } from "@fullstack/shared";
import { query } from "../db/pool.js";

export interface ContactInput {
  firstName: string;
  lastName: string;
  email?: string | null;
  phone?: string | null;
  title?: string | null;
  companyId?: string | null;
  ownerId?: string | null;
  notes?: string | null;
}

interface ContactRow {
  id: string;
  first_name: string;
  last_name: string;
  email: string | null;
  phone: string | null;
  title: string | null;
  company_id: string | null;
  company_name: string | null;
  owner_id: string | null;
  owner_name: string | null;
  notes: string | null;
  created_at: Date;
  updated_at: Date;
}

const contactSelect = `
  select ct.id,
         ct.first_name,
         ct.last_name,
         ct.email,
         ct.phone,
         ct.title,
         ct.company_id,
         co.name as company_name,
         ct.owner_id,
         u.name as owner_name,
         ct.notes,
         ct.created_at,
         ct.updated_at
    from contacts ct
    left join companies co on co.id = ct.company_id
    left join users u on u.id = ct.owner_id
`;

function mapContact(row: ContactRow): Contact {
  return {
    id: row.id,
    firstName: row.first_name,
    lastName: row.last_name,
    email: row.email,
    phone: row.phone,
    title: row.title,
    companyId: row.company_id,
    companyName: row.company_name,
    ownerId: row.owner_id,
    ownerName: row.owner_name,
    notes: row.notes,
    createdAt: new Date(row.created_at).toISOString(),
    updatedAt: new Date(row.updated_at).toISOString(),
  };
}

export async function listContacts(search?: string): Promise<Contact[]> {
  const trimmed = search?.trim();
  const params: unknown[] = [];
  let where = "";

  if (trimmed) {
    params.push(`%${trimmed}%`);
    where = `
      where ct.first_name ilike $1
         or ct.last_name ilike $1
         or coalesce(ct.email, '') ilike $1
         or coalesce(ct.title, '') ilike $1
         or coalesce(co.name, '') ilike $1
    `;
  }

  const result = await query<ContactRow>(
    `${contactSelect} ${where}
      order by lower(ct.last_name) asc, lower(ct.first_name) asc`,
    params,
  );

  return result.rows.map(mapContact);
}

export async function getContact(id: string): Promise<Contact | null> {
  const result = await query<ContactRow>(
    `${contactSelect} where ct.id = $1`,
    [id],
  );
  const row = result.rows[0];
  return row ? mapContact(row) : null;
}

export async function createContact(
  input: ContactInput,
  ownerId: string,
): Promise<Contact> {
  const result = await query<{ id: string }>(
    `insert into contacts
       (first_name, last_name, email, phone, title, company_id, owner_id, notes)
     values ($1, $2, $3, $4, $5, $6, $7, $8)
     returning id`,
    [
      input.firstName,
      input.lastName,
      input.email ?? null,
      input.phone ?? null,
      input.title ?? null,
      input.companyId ?? null,
      input.ownerId ?? ownerId,
      input.notes ?? null,
    ],
  );

  const created = await getContact(result.rows[0]!.id);
  if (!created) {
    throw new Error("Contact could not be loaded after creation");
  }
  return created;
}

export async function updateContact(
  id: string,
  input: ContactInput,
  fallbackOwnerId: string,
): Promise<Contact | null> {
  const result = await query(
    `update contacts
        set first_name = $2,
            last_name = $3,
            email = $4,
            phone = $5,
            title = $6,
            company_id = $7,
            owner_id = $8,
            notes = $9
      where id = $1`,
    [
      id,
      input.firstName,
      input.lastName,
      input.email ?? null,
      input.phone ?? null,
      input.title ?? null,
      input.companyId ?? null,
      input.ownerId ?? fallbackOwnerId,
      input.notes ?? null,
    ],
  );

  if (!result.rowCount) {
    return null;
  }

  return getContact(id);
}

export async function deleteContact(id: string): Promise<boolean> {
  const result = await query("delete from contacts where id = $1", [id]);
  return Boolean(result.rowCount);
}
