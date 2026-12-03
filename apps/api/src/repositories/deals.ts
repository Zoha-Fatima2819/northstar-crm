import type { Deal, DealStage } from "@fullstack/shared";
import { query } from "../db/pool.js";

export interface DealInput {
  title: string;
  companyId?: string | null;
  contactId?: string | null;
  valueCents: number;
  currency: string;
  stage: DealStage;
  expectedCloseDate?: string | null;
  ownerId?: string | null;
  notes?: string | null;
}

interface DealRow {
  id: string;
  title: string;
  company_id: string | null;
  company_name: string | null;
  contact_id: string | null;
  contact_name: string | null;
  value_cents: string;
  currency: string;
  stage: DealStage;
  expected_close_date: string | null;
  owner_id: string | null;
  owner_name: string | null;
  notes: string | null;
  created_at: Date;
  updated_at: Date;
}

const dealSelect = `
  select d.id,
         d.title,
         d.company_id,
         co.name as company_name,
         d.contact_id,
         case when ct.id is null then null
              else ct.first_name || ' ' || ct.last_name end as contact_name,
         d.value_cents::text as value_cents,
         d.currency,
         d.stage,
         to_char(d.expected_close_date, 'YYYY-MM-DD') as expected_close_date,
         d.owner_id,
         u.name as owner_name,
         d.notes,
         d.created_at,
         d.updated_at
    from deals d
    left join companies co on co.id = d.company_id
    left join contacts ct on ct.id = d.contact_id
    left join users u on u.id = d.owner_id
`;

function mapDeal(row: DealRow): Deal {
  return {
    id: row.id,
    title: row.title,
    companyId: row.company_id,
    companyName: row.company_name,
    contactId: row.contact_id,
    contactName: row.contact_name,
    valueCents: Number(row.value_cents),
    currency: row.currency,
    stage: row.stage,
    expectedCloseDate: row.expected_close_date,
    ownerId: row.owner_id,
    ownerName: row.owner_name,
    notes: row.notes,
    createdAt: new Date(row.created_at).toISOString(),
    updatedAt: new Date(row.updated_at).toISOString(),
  };
}

export async function listDeals(options?: {
  search?: string;
  stage?: DealStage;
}): Promise<Deal[]> {
  const conditions: string[] = [];
  const params: unknown[] = [];

  if (options?.search?.trim()) {
    params.push(`%${options.search.trim()}%`);
    conditions.push(
      `(d.title ilike $${params.length} or coalesce(co.name, '') ilike $${params.length})`,
    );
  }

  if (options?.stage) {
    params.push(options.stage);
    conditions.push(`d.stage = $${params.length}`);
  }

  const where = conditions.length > 0 ? `where ${conditions.join(" and ")}` : "";

  const result = await query<DealRow>(
    `${dealSelect} ${where}
      order by
        case d.stage
          when 'lead' then 1
          when 'qualified' then 2
          when 'proposal' then 3
          when 'won' then 4
          else 5
        end,
        d.expected_close_date asc nulls last,
        d.created_at desc`,
    params,
  );

  return result.rows.map(mapDeal);
}

export async function getDeal(id: string): Promise<Deal | null> {
  const result = await query<DealRow>(`${dealSelect} where d.id = $1`, [id]);
  const row = result.rows[0];
  return row ? mapDeal(row) : null;
}

export async function createDeal(
  input: DealInput,
  ownerId: string,
): Promise<Deal> {
  const result = await query<{ id: string }>(
    `insert into deals
       (title, company_id, contact_id, value_cents, currency, stage,
        expected_close_date, owner_id, notes)
     values ($1, $2, $3, $4, $5, $6, $7, $8, $9)
     returning id`,
    [
      input.title,
      input.companyId ?? null,
      input.contactId ?? null,
      input.valueCents,
      input.currency,
      input.stage,
      input.expectedCloseDate || null,
      input.ownerId ?? ownerId,
      input.notes ?? null,
    ],
  );

  const created = await getDeal(result.rows[0]!.id);
  if (!created) {
    throw new Error("Deal could not be loaded after creation");
  }
  return created;
}

export async function updateDeal(
  id: string,
  input: DealInput,
  fallbackOwnerId: string,
): Promise<Deal | null> {
  const result = await query(
    `update deals
        set title = $2,
            company_id = $3,
            contact_id = $4,
            value_cents = $5,
            currency = $6,
            stage = $7,
            expected_close_date = $8,
            owner_id = $9,
            notes = $10
      where id = $1`,
    [
      id,
      input.title,
      input.companyId ?? null,
      input.contactId ?? null,
      input.valueCents,
      input.currency,
      input.stage,
      input.expectedCloseDate || null,
      input.ownerId ?? fallbackOwnerId,
      input.notes ?? null,
    ],
  );

  if (!result.rowCount) {
    return null;
  }

  return getDeal(id);
}

export async function deleteDeal(id: string): Promise<boolean> {
  const result = await query("delete from deals where id = $1", [id]);
  return Boolean(result.rowCount);
}
