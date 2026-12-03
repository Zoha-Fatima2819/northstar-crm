import type { Company } from "@fullstack/shared";
import { query } from "../db/pool.js";

export interface CompanyInput {
  name: string;
  website?: string | null;
  industry?: string | null;
  phone?: string | null;
  notes?: string | null;
  ownerId?: string | null;
}

interface CompanyRow {
  id: string;
  name: string;
  website: string | null;
  industry: string | null;
  phone: string | null;
  notes: string | null;
  owner_id: string | null;
  owner_name: string | null;
  contact_count: number;
  open_deal_value_cents: string;
  created_at: Date;
  updated_at: Date;
}

const companySelect = `
  select c.id,
         c.name,
         c.website,
         c.industry,
         c.phone,
         c.notes,
         c.owner_id,
         u.name as owner_name,
         (select count(*)::int from contacts ct where ct.company_id = c.id)
           as contact_count,
         (select coalesce(sum(d.value_cents), 0)::text
            from deals d
           where d.company_id = c.id
             and d.stage in ('lead', 'qualified', 'proposal'))
           as open_deal_value_cents,
         c.created_at,
         c.updated_at
    from companies c
    left join users u on u.id = c.owner_id
`;

function mapCompany(row: CompanyRow): Company {
  return {
    id: row.id,
    name: row.name,
    website: row.website,
    industry: row.industry,
    phone: row.phone,
    notes: row.notes,
    ownerId: row.owner_id,
    ownerName: row.owner_name,
    contactCount: row.contact_count,
    openDealValueCents: Number(row.open_deal_value_cents),
    createdAt: new Date(row.created_at).toISOString(),
    updatedAt: new Date(row.updated_at).toISOString(),
  };
}

export async function listCompanies(search?: string): Promise<Company[]> {
  const trimmed = search?.trim();
  const params: unknown[] = [];
  let where = "";

  if (trimmed) {
    params.push(`%${trimmed}%`);
    where = `where c.name ilike $1 or coalesce(c.industry, '') ilike $1`;
  }

  const result = await query<CompanyRow>(
    `${companySelect} ${where} order by lower(c.name) asc`,
    params,
  );

  return result.rows.map(mapCompany);
}

export async function getCompany(id: string): Promise<Company | null> {
  const result = await query<CompanyRow>(
    `${companySelect} where c.id = $1`,
    [id],
  );
  const row = result.rows[0];
  return row ? mapCompany(row) : null;
}

export async function createCompany(
  input: CompanyInput,
  ownerId: string,
): Promise<Company> {
  const result = await query<{ id: string }>(
    `insert into companies (name, website, industry, phone, notes, owner_id)
     values ($1, $2, $3, $4, $5, $6)
     returning id`,
    [
      input.name,
      input.website ?? null,
      input.industry ?? null,
      input.phone ?? null,
      input.notes ?? null,
      input.ownerId ?? ownerId,
    ],
  );

  const created = await getCompany(result.rows[0]!.id);
  if (!created) {
    throw new Error("Company could not be loaded after creation");
  }
  return created;
}

export async function updateCompany(
  id: string,
  input: CompanyInput,
  fallbackOwnerId: string,
): Promise<Company | null> {
  const result = await query(
    `update companies
        set name = $2,
            website = $3,
            industry = $4,
            phone = $5,
            notes = $6,
            owner_id = $7
      where id = $1`,
    [
      id,
      input.name,
      input.website ?? null,
      input.industry ?? null,
      input.phone ?? null,
      input.notes ?? null,
      input.ownerId ?? fallbackOwnerId,
    ],
  );

  if (!result.rowCount) {
    return null;
  }

  return getCompany(id);
}

export async function deleteCompany(id: string): Promise<boolean> {
  const result = await query("delete from companies where id = $1", [id]);
  return Boolean(result.rowCount);
}
