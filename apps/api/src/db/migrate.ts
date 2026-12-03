import { logger } from "../logger.js";
import { pool } from "./pool.js";

interface Migration {
  id: string;
  sql: string;
}

const migrations: Migration[] = [
  {
    id: "001_initial_schema",
    sql: `
      create table users (
        id uuid primary key default gen_random_uuid(),
        name text not null check (char_length(name) between 1 and 120),
        email text not null,
        password_hash text not null,
        role text not null default 'member' check (role in ('admin', 'member')),
        is_active boolean not null default true,
        created_at timestamptz not null default now(),
        updated_at timestamptz not null default now()
      );
      create unique index users_email_unique on users (lower(email));

      create table sessions (
        id uuid primary key default gen_random_uuid(),
        token_hash text not null unique,
        user_id uuid not null references users (id) on delete cascade,
        expires_at timestamptz not null,
        created_at timestamptz not null default now(),
        last_seen_at timestamptz not null default now()
      );
      create index sessions_user_id_idx on sessions (user_id);
      create index sessions_expires_at_idx on sessions (expires_at);

      create table companies (
        id uuid primary key default gen_random_uuid(),
        name text not null check (char_length(name) between 1 and 160),
        website text,
        industry text,
        phone text,
        notes text,
        owner_id uuid references users (id) on delete set null,
        created_at timestamptz not null default now(),
        updated_at timestamptz not null default now()
      );
      create index companies_name_idx on companies (lower(name));
      create index companies_owner_id_idx on companies (owner_id);

      create table contacts (
        id uuid primary key default gen_random_uuid(),
        first_name text not null check (char_length(first_name) between 1 and 80),
        last_name text not null check (char_length(last_name) between 1 and 80),
        email text,
        phone text,
        title text,
        company_id uuid references companies (id) on delete set null,
        owner_id uuid references users (id) on delete set null,
        notes text,
        created_at timestamptz not null default now(),
        updated_at timestamptz not null default now()
      );
      create index contacts_name_idx on contacts (lower(first_name), lower(last_name));
      create index contacts_company_id_idx on contacts (company_id);
      create index contacts_owner_id_idx on contacts (owner_id);

      create table deals (
        id uuid primary key default gen_random_uuid(),
        title text not null check (char_length(title) between 1 and 160),
        company_id uuid references companies (id) on delete set null,
        contact_id uuid references contacts (id) on delete set null,
        value_cents bigint not null default 0 check (value_cents >= 0),
        currency text not null default 'USD' check (char_length(currency) = 3),
        stage text not null default 'lead'
          check (stage in ('lead', 'qualified', 'proposal', 'won', 'lost')),
        expected_close_date date,
        owner_id uuid references users (id) on delete set null,
        notes text,
        created_at timestamptz not null default now(),
        updated_at timestamptz not null default now()
      );
      create index deals_stage_idx on deals (stage);
      create index deals_company_id_idx on deals (company_id);
      create index deals_contact_id_idx on deals (contact_id);
      create index deals_owner_id_idx on deals (owner_id);
      create index deals_expected_close_date_idx on deals (expected_close_date);

      create table activities (
        id uuid primary key default gen_random_uuid(),
        type text not null default 'note'
          check (type in ('call', 'email', 'meeting', 'note', 'task')),
        subject text not null check (char_length(subject) between 1 and 200),
        body text,
        company_id uuid references companies (id) on delete set null,
        contact_id uuid references contacts (id) on delete set null,
        deal_id uuid references deals (id) on delete set null,
        due_at timestamptz,
        completed_at timestamptz,
        created_by uuid references users (id) on delete set null,
        created_at timestamptz not null default now(),
        updated_at timestamptz not null default now()
      );
      create index activities_due_at_idx on activities (due_at);
      create index activities_completed_at_idx on activities (completed_at);
      create index activities_company_id_idx on activities (company_id);
      create index activities_contact_id_idx on activities (contact_id);
      create index activities_deal_id_idx on activities (deal_id);

      create or replace function set_updated_at()
      returns trigger as $$
      begin
        new.updated_at = now();
        return new;
      end;
      $$ language plpgsql;

      create trigger users_set_updated_at before update on users
        for each row execute function set_updated_at();
      create trigger companies_set_updated_at before update on companies
        for each row execute function set_updated_at();
      create trigger contacts_set_updated_at before update on contacts
        for each row execute function set_updated_at();
      create trigger deals_set_updated_at before update on deals
        for each row execute function set_updated_at();
      create trigger activities_set_updated_at before update on activities
        for each row execute function set_updated_at();
    `,
  },
];

const MIGRATION_LOCK_ID = 728_319_445;

/**
 * Applies pending migrations in order, guarded by a Postgres advisory lock so
 * multiple API replicas can start at the same time safely.
 */
export async function runMigrations(): Promise<void> {
  const client = await pool.connect();

  try {
    await client.query("BEGIN");
    await client.query("select pg_advisory_xact_lock($1)", [
      MIGRATION_LOCK_ID,
    ]);
    await client.query(`
      create table if not exists schema_migrations (
        id text primary key,
        applied_at timestamptz not null default now()
      )
    `);

    for (const migration of migrations) {
      const applied = await client.query(
        "select 1 from schema_migrations where id = $1",
        [migration.id],
      );

      if (applied.rowCount) {
        continue;
      }

      logger.info({ migration: migration.id }, "applying migration");
      await client.query(migration.sql);
      await client.query("insert into schema_migrations (id) values ($1)", [
        migration.id,
      ]);
    }

    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}
