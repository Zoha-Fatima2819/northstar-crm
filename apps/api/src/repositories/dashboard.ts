import {
  DEAL_STAGES,
  type DashboardData,
  type PipelineStageTotal,
} from "@fullstack/shared";
import { query } from "../db/pool.js";
import { listActivities } from "./activities.js";
import { listDeals } from "./deals.js";

interface TotalsRow {
  companies: number;
  contacts: number;
  open_deals: number;
  open_pipeline_value_cents: string;
  activities_due: number;
}

interface PipelineRow {
  stage: string;
  count: number;
  value_cents: string;
}

export async function getDashboard(): Promise<DashboardData> {
  const totalsResult = await query<TotalsRow>(`
    select
      (select count(*)::int from companies) as companies,
      (select count(*)::int from contacts) as contacts,
      (select count(*)::int from deals
        where stage in ('lead', 'qualified', 'proposal')) as open_deals,
      (select coalesce(sum(value_cents), 0)::text from deals
        where stage in ('lead', 'qualified', 'proposal'))
        as open_pipeline_value_cents,
      (select count(*)::int from activities where completed_at is null)
        as activities_due
  `);

  const totals = totalsResult.rows[0]!;

  const pipelineResult = await query<PipelineRow>(`
    select stage, count(*)::int as count, coalesce(sum(value_cents), 0)::text as value_cents
      from deals
     group by stage
  `);

  const byStage = new Map(
    pipelineResult.rows.map((row) => [row.stage, row]),
  );

  const pipeline: PipelineStageTotal[] = DEAL_STAGES.map((stage) => {
    const row = byStage.get(stage);
    return {
      stage,
      count: row?.count ?? 0,
      valueCents: Number(row?.value_cents ?? 0),
    };
  });

  const [deals, activities] = await Promise.all([
    listDeals(),
    listActivities({ filter: "open", limit: 5 }),
  ]);

  return {
    totals: {
      companies: totals.companies,
      contacts: totals.contacts,
      openDeals: totals.open_deals,
      openPipelineValueCents: Number(totals.open_pipeline_value_cents),
      activitiesDue: totals.activities_due,
    },
    pipeline,
    recentDeals: deals.slice(0, 5),
    upcomingActivities: activities,
  };
}
