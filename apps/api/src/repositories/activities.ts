import type { Activity, ActivityType } from "@fullstack/shared";
import { query } from "../db/pool.js";

export interface ActivityInput {
  type: ActivityType;
  subject: string;
  body?: string | null;
  companyId?: string | null;
  contactId?: string | null;
  dealId?: string | null;
  dueAt?: string | null;
  completedAt?: string | null;
}

export type ActivityFilter = "open" | "completed" | "all";

interface ActivityRow {
  id: string;
  type: ActivityType;
  subject: string;
  body: string | null;
  company_id: string | null;
  company_name: string | null;
  contact_id: string | null;
  contact_name: string | null;
  deal_id: string | null;
  deal_title: string | null;
  due_at: Date | null;
  completed_at: Date | null;
  created_by: string | null;
  created_at: Date;
  updated_at: Date;
}

const activitySelect = `
  select a.id,
         a.type,
         a.subject,
         a.body,
         a.company_id,
         co.name as company_name,
         a.contact_id,
         case when ct.id is null then null
              else ct.first_name || ' ' || ct.last_name end as contact_name,
         a.deal_id,
         d.title as deal_title,
         a.due_at,
         a.completed_at,
         a.created_by,
         a.created_at,
         a.updated_at
    from activities a
    left join companies co on co.id = a.company_id
    left join contacts ct on ct.id = a.contact_id
    left join deals d on d.id = a.deal_id
`;

function toIso(value: Date | null): string | null {
  return value ? new Date(value).toISOString() : null;
}

function mapActivity(row: ActivityRow): Activity {
  return {
    id: row.id,
    type: row.type,
    subject: row.subject,
    body: row.body,
    companyId: row.company_id,
    companyName: row.company_name,
    contactId: row.contact_id,
    contactName: row.contact_name,
    dealId: row.deal_id,
    dealTitle: row.deal_title,
    dueAt: toIso(row.due_at),
    completedAt: toIso(row.completed_at),
    createdBy: row.created_by,
    createdAt: new Date(row.created_at).toISOString(),
    updatedAt: new Date(row.updated_at).toISOString(),
  };
}

export async function listActivities(options?: {
  filter?: ActivityFilter;
  search?: string;
  limit?: number;
}): Promise<Activity[]> {
  const conditions: string[] = [];
  const params: unknown[] = [];

  if (options?.filter === "open") {
    conditions.push("a.completed_at is null");
  } else if (options?.filter === "completed") {
    conditions.push("a.completed_at is not null");
  }

  if (options?.search?.trim()) {
    params.push(`%${options.search.trim()}%`);
    conditions.push(
      `(a.subject ilike $${params.length} or coalesce(a.body, '') ilike $${params.length})`,
    );
  }

  const where = conditions.length > 0 ? `where ${conditions.join(" and ")}` : "";
  const limit = options?.limit ? `limit ${Math.min(options.limit, 200)}` : "";

  const result = await query<ActivityRow>(
    `${activitySelect} ${where}
      order by
        case when a.completed_at is null then 0 else 1 end,
        a.due_at asc nulls last,
        a.created_at desc
      ${limit}`,
    params,
  );

  return result.rows.map(mapActivity);
}

export async function getActivity(id: string): Promise<Activity | null> {
  const result = await query<ActivityRow>(
    `${activitySelect} where a.id = $1`,
    [id],
  );
  const row = result.rows[0];
  return row ? mapActivity(row) : null;
}

export async function createActivity(
  input: ActivityInput,
  createdBy: string,
): Promise<Activity> {
  const result = await query<{ id: string }>(
    `insert into activities
       (type, subject, body, company_id, contact_id, deal_id, due_at,
        completed_at, created_by)
     values ($1, $2, $3, $4, $5, $6, $7, $8, $9)
     returning id`,
    [
      input.type,
      input.subject,
      input.body ?? null,
      input.companyId ?? null,
      input.contactId ?? null,
      input.dealId ?? null,
      input.dueAt || null,
      input.completedAt || null,
      createdBy,
    ],
  );

  const created = await getActivity(result.rows[0]!.id);
  if (!created) {
    throw new Error("Activity could not be loaded after creation");
  }
  return created;
}

export async function updateActivity(
  id: string,
  input: ActivityInput,
): Promise<Activity | null> {
  const result = await query(
    `update activities
        set type = $2,
            subject = $3,
            body = $4,
            company_id = $5,
            contact_id = $6,
            deal_id = $7,
            due_at = $8,
            completed_at = $9
      where id = $1`,
    [
      id,
      input.type,
      input.subject,
      input.body ?? null,
      input.companyId ?? null,
      input.contactId ?? null,
      input.dealId ?? null,
      input.dueAt || null,
      input.completedAt || null,
    ],
  );

  if (!result.rowCount) {
    return null;
  }

  return getActivity(id);
}

export async function setActivityCompleted(
  id: string,
  completed: boolean,
): Promise<Activity | null> {
  const result = await query(
    `update activities
        set completed_at = case when $2 then now() else null end
      where id = $1`,
    [id, completed],
  );

  if (!result.rowCount) {
    return null;
  }

  return getActivity(id);
}

export async function deleteActivity(id: string): Promise<boolean> {
  const result = await query("delete from activities where id = $1", [id]);
  return Boolean(result.rowCount);
}
