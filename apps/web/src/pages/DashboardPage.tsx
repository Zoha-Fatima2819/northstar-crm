import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import {
  DEAL_STAGE_LABELS,
  OPEN_DEAL_STAGES,
  type DashboardData,
} from "@fullstack/shared";
import { api } from "../api/client";
import { EmptyState } from "../components/EmptyState";
import { FormError } from "../components/FormError";
import { PageHeader } from "../components/PageHeader";
import { formatCurrency, formatDate, formatDateTime } from "../lib/format";

export function DashboardPage() {
  const { data, isLoading, error } = useQuery({
    queryKey: ["dashboard"],
    queryFn: async () => {
      const result = await api.get<{ dashboard: DashboardData }>("/dashboard");
      return result.dashboard;
    },
  });

  if (isLoading) {
    return <p className="muted">Loading your workspace…</p>;
  }

  if (error) {
    return <FormError error={error} />;
  }

  if (!data) {
    return null;
  }

  const { totals, pipeline, recentDeals, upcomingActivities } = data;
  const openPipeline = pipeline.filter((stage) =>
    OPEN_DEAL_STAGES.includes(stage.stage),
  );
  const maxPipeline = Math.max(
    1,
    ...openPipeline.map((stage) => stage.valueCents),
  );

  const hasData = totals.companies > 0 || totals.contacts > 0;

  return (
    <div className="page">
      <PageHeader
        title="Dashboard"
        subtitle="A quick read on pipeline and what needs attention."
        action={
          <Link className="button primary" to="/companies">
            Add a company
          </Link>
        }
      />

      <section className="metrics">
        <article className="metric">
          <span>Companies</span>
          <strong>{totals.companies}</strong>
          <small>Accounts in your book</small>
        </article>
        <article className="metric">
          <span>Contacts</span>
          <strong>{totals.contacts}</strong>
          <small>People you know</small>
        </article>
        <article className="metric">
          <span>Open deals</span>
          <strong>{totals.openDeals}</strong>
          <small>Lead, qualified, proposal</small>
        </article>
        <article className="metric accent">
          <span>Open pipeline</span>
          <strong>{formatCurrency(totals.openPipelineValueCents)}</strong>
          <small>Value of open deals</small>
        </article>
        <article className="metric">
          <span>Open activities</span>
          <strong>{totals.activitiesDue}</strong>
          <small>Follow-ups not completed</small>
        </article>
      </section>

      {!hasData && (
        <EmptyState
          title="Your workspace is empty"
          description="Start by adding a company, then attach contacts, deals, and follow-ups to it."
          action={
            <Link className="button primary" to="/companies">
              Add your first company
            </Link>
          }
        />
      )}

      <div className="dashboard-grid">
        <section className="panel">
          <div className="panel-header">
            <h2>Pipeline</h2>
            <Link to="/deals" className="text-link">
              View deals
            </Link>
          </div>

          <div className="pipeline">
            {openPipeline.map((stage) => (
              <div className="pipeline-row" key={stage.stage}>
                <div className="pipeline-label">
                  <span>{DEAL_STAGE_LABELS[stage.stage]}</span>
                  <strong>{formatCurrency(stage.valueCents)}</strong>
                </div>
                <div className="pipeline-track">
                  <div
                    className={`pipeline-fill stage-${stage.stage}`}
                    style={{
                      width: `${Math.max(
                        stage.valueCents > 0 ? 4 : 0,
                        (stage.valueCents / maxPipeline) * 100,
                      )}%`,
                    }}
                  />
                </div>
                <span className="pipeline-count">
                  {stage.count} {stage.count === 1 ? "deal" : "deals"}
                </span>
              </div>
            ))}
          </div>

          <div className="closed-row">
            {pipeline
              .filter((stage) => !OPEN_DEAL_STAGES.includes(stage.stage))
              .map((stage) => (
                <div key={stage.stage} className="closed-stat">
                  <span className={`badge stage-${stage.stage}`}>
                    {DEAL_STAGE_LABELS[stage.stage]}
                  </span>
                  <strong>{stage.count}</strong>
                  <span className="muted">
                    {formatCurrency(stage.valueCents)}
                  </span>
                </div>
              ))}
          </div>
        </section>

        <section className="panel">
          <div className="panel-header">
            <h2>Recent deals</h2>
            <Link to="/deals" className="text-link">
              All deals
            </Link>
          </div>

          {recentDeals.length === 0 ? (
            <p className="muted">No deals yet.</p>
          ) : (
            <ul className="compact-list">
              {recentDeals.map((deal) => (
                <li key={deal.id}>
                  <div>
                    <strong>{deal.title}</strong>
                    <span>{deal.companyName ?? "No company"}</span>
                  </div>
                  <div className="compact-meta">
                    <span className={`badge stage-${deal.stage}`}>
                      {DEAL_STAGE_LABELS[deal.stage]}
                    </span>
                    <strong>{formatCurrency(deal.valueCents, deal.currency)}</strong>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="panel">
          <div className="panel-header">
            <h2>Next follow-ups</h2>
            <Link to="/activities" className="text-link">
              All activities
            </Link>
          </div>

          {upcomingActivities.length === 0 ? (
            <p className="muted">Nothing scheduled. Enjoy the quiet.</p>
          ) : (
            <ul className="compact-list">
              {upcomingActivities.map((activity) => (
                <li key={activity.id}>
                  <div>
                    <strong>{activity.subject}</strong>
                    <span>
                      {activity.companyName ??
                        activity.dealTitle ??
                        "No link"}
                    </span>
                  </div>
                  <div className="compact-meta">
                    <span className={`badge type-${activity.type}`}>
                      {activity.type}
                    </span>
                    <span className="muted">
                      {formatDateTime(activity.dueAt)}
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="panel">
          <div className="panel-header">
            <h2>Closed this period</h2>
          </div>
          <div className="closed-summary">
            {pipeline
              .filter((stage) => stage.stage === "won" || stage.stage === "lost")
              .map((stage) => (
                <div key={stage.stage} className="closed-card">
                  <span className={`badge stage-${stage.stage}`}>
                    {DEAL_STAGE_LABELS[stage.stage]}
                  </span>
                  <strong>{formatCurrency(stage.valueCents)}</strong>
                  <span className="muted">
                    {stage.count} {stage.count === 1 ? "deal" : "deals"}
                  </span>
                </div>
              ))}
            <div className="closed-card">
              <span className="muted">Last updated</span>
              <strong>{formatDate(new Date().toISOString())}</strong>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
