import { useMemo, useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ACTIVITY_TYPES,
  ACTIVITY_TYPE_LABELS,
  type Activity,
  type ActivityType,
  type Company,
  type Contact,
  type Deal,
} from "@fullstack/shared";
import { api } from "../api/client";
import { EmptyState } from "../components/EmptyState";
import { FormError } from "../components/FormError";
import { Modal } from "../components/Modal";
import { PageHeader } from "../components/PageHeader";
import {
  formatDateTime,
  fromDateTimeLocal,
  isOverdue,
  toDateTimeLocal,
} from "../lib/format";

type Filter = "open" | "completed" | "all";

interface ActivityFormState {
  type: ActivityType;
  subject: string;
  body: string;
  companyId: string;
  contactId: string;
  dealId: string;
  dueAt: string;
  completedAt: string | null;
}

const emptyForm: ActivityFormState = {
  type: "task",
  subject: "",
  body: "",
  companyId: "",
  contactId: "",
  dealId: "",
  dueAt: "",
  completedAt: null,
};

function toPayload(form: ActivityFormState) {
  return {
    type: form.type,
    subject: form.subject.trim(),
    body: form.body.trim() || null,
    companyId: form.companyId || null,
    contactId: form.contactId || null,
    dealId: form.dealId || null,
    dueAt: fromDateTimeLocal(form.dueAt),
    completedAt: form.completedAt,
  };
}

const filterLabels: Record<Filter, string> = {
  open: "Open",
  completed: "Completed",
  all: "All",
};

export function ActivitiesPage() {
  const queryClient = useQueryClient();
  const [filter, setFilter] = useState<Filter>("open");
  const [search, setSearch] = useState("");
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Activity | null>(null);
  const [form, setForm] = useState<ActivityFormState>(emptyForm);
  const [formError, setFormError] = useState<unknown>(null);

  const activitiesQuery = useQuery({
    queryKey: ["activities", filter],
    queryFn: async () => {
      const result = await api.get<{ activities: Activity[] }>(
        `/activities?filter=${filter}`,
      );
      return result.activities;
    },
  });

  const companiesQuery = useQuery({
    queryKey: ["companies"],
    queryFn: async () => {
      const result = await api.get<{ companies: Company[] }>("/companies");
      return result.companies;
    },
  });

  const contactsQuery = useQuery({
    queryKey: ["contacts"],
    queryFn: async () => {
      const result = await api.get<{ contacts: Contact[] }>("/contacts");
      return result.contacts;
    },
  });

  const dealsQuery = useQuery({
    queryKey: ["deals"],
    queryFn: async () => {
      const result = await api.get<{ deals: Deal[] }>("/deals");
      return result.deals;
    },
  });

  const invalidate = async () => {
    await queryClient.invalidateQueries({ queryKey: ["activities"] });
    await queryClient.invalidateQueries({ queryKey: ["dashboard"] });
  };

  const saveMutation = useMutation({
    mutationFn: async (values: ActivityFormState) => {
      if (editing) {
        await api.put(`/activities/${editing.id}`, toPayload(values));
      } else {
        await api.post("/activities", toPayload(values));
      }
    },
    onSuccess: async () => {
      await invalidate();
      setFormOpen(false);
    },
    onError: (error) => setFormError(error),
  });

  const toggleMutation = useMutation({
    mutationFn: ({ id, completed }: { id: string; completed: boolean }) =>
      api.patch(`/activities/${id}/complete`, { completed }),
    onSuccess: invalidate,
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/activities/${id}`),
    onSuccess: invalidate,
  });

  const activities = activitiesQuery.data ?? [];
  const companies = companiesQuery.data ?? [];
  const contacts = contactsQuery.data ?? [];
  const deals = dealsQuery.data ?? [];

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) {
      return activities;
    }
    return activities.filter((activity) =>
      [activity.subject, activity.body, activity.companyName, activity.contactName]
        .filter(Boolean)
        .some((value) => value!.toLowerCase().includes(term)),
    );
  }, [activities, search]);

  function openCreate() {
    setEditing(null);
    setForm(emptyForm);
    setFormError(null);
    setFormOpen(true);
  }

  function openEdit(activity: Activity) {
    setEditing(activity);
    setForm({
      type: activity.type,
      subject: activity.subject,
      body: activity.body ?? "",
      companyId: activity.companyId ?? "",
      contactId: activity.contactId ?? "",
      dealId: activity.dealId ?? "",
      dueAt: toDateTimeLocal(activity.dueAt),
      completedAt: activity.completedAt,
    });
    setFormError(null);
    setFormOpen(true);
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);
    saveMutation.mutate(form);
  }

  return (
    <div className="page">
      <PageHeader
        title="Activities"
        subtitle="Calls, emails, meetings, and follow-ups."
        action={
          <button type="button" className="button primary" onClick={openCreate}>
            Add activity
          </button>
        }
      />

      <div className="toolbar">
        <input
          className="search"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Search activities…"
          aria-label="Search activities"
        />
        <div className="tabs inline">
          {(Object.keys(filterLabels) as Filter[]).map((value) => (
            <button
              key={value}
              type="button"
              className={filter === value ? "tab active" : "tab"}
              onClick={() => setFilter(value)}
            >
              {filterLabels[value]}
            </button>
          ))}
        </div>
      </div>

      {activitiesQuery.error && <FormError error={activitiesQuery.error} />}

      {!activitiesQuery.isLoading && activities.length === 0 ? (
        <EmptyState
          title={
            filter === "open"
              ? "No open activities"
              : filter === "completed"
                ? "Nothing completed yet"
                : "No activities yet"
          }
          description="Schedule the next step so nothing slips through the cracks."
          action={
            <button type="button" className="button primary" onClick={openCreate}>
              Add an activity
            </button>
          }
        />
      ) : (
        <div className="activity-list panel">
          {filtered.map((activity) => {
            const completed = Boolean(activity.completedAt);
            const overdue = !completed && isOverdue(activity.dueAt);

            return (
              <article
                key={activity.id}
                className={`activity-item ${completed ? "completed" : ""}`}
              >
                <input
                  type="checkbox"
                  className="activity-check"
                  checked={completed}
                  onChange={() =>
                    toggleMutation.mutate({
                      id: activity.id,
                      completed: !completed,
                    })
                  }
                  aria-label={
                    completed
                      ? `Mark ${activity.subject} as open`
                      : `Complete ${activity.subject}`
                  }
                />
                <div className="activity-main">
                  <div className="activity-title">
                    <span className={`badge type-${activity.type}`}>
                      {ACTIVITY_TYPE_LABELS[activity.type]}
                    </span>
                    <strong>{activity.subject}</strong>
                    {overdue && <span className="badge overdue">Overdue</span>}
                  </div>
                  {activity.body && (
                    <p className="activity-body">{activity.body}</p>
                  )}
                  <div className="activity-meta">
                    <span>{formatDateTime(activity.dueAt)}</span>
                    {activity.companyName && (
                      <span>{activity.companyName}</span>
                    )}
                    {activity.contactName && <span>{activity.contactName}</span>}
                    {activity.dealTitle && <span>{activity.dealTitle}</span>}
                  </div>
                </div>
                <div className="activity-actions">
                  <button
                    type="button"
                    className="button small ghost"
                    onClick={() => openEdit(activity)}
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    className="button small danger"
                    onClick={() => {
                      if (window.confirm("Delete this activity?")) {
                        deleteMutation.mutate(activity.id);
                      }
                    }}
                  >
                    Delete
                  </button>
                </div>
              </article>
            );
          })}
          {filtered.length === 0 && activities.length > 0 && (
            <p className="muted table-empty">No activities match “{search}”.</p>
          )}
        </div>
      )}

      <Modal
        open={formOpen}
        title={editing ? "Edit activity" : "Add activity"}
        onClose={() => setFormOpen(false)}
      >
        <form className="form" onSubmit={handleSubmit}>
          <div className="field-row">
            <label className="field">
              <span>Type</span>
              <select
                value={form.type}
                onChange={(event) =>
                  setForm({
                    ...form,
                    type: event.target.value as ActivityType,
                  })
                }
              >
                {ACTIVITY_TYPES.map((type) => (
                  <option key={type} value={type}>
                    {ACTIVITY_TYPE_LABELS[type]}
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              <span>Due</span>
              <input
                type="datetime-local"
                value={form.dueAt}
                onChange={(event) =>
                  setForm({ ...form, dueAt: event.target.value })
                }
              />
            </label>
          </div>
          <label className="field">
            <span>Subject *</span>
            <input
              value={form.subject}
              onChange={(event) =>
                setForm({ ...form, subject: event.target.value })
              }
              required
              maxLength={200}
            />
          </label>
          <div className="field-row">
            <label className="field">
              <span>Company</span>
              <select
                value={form.companyId}
                onChange={(event) =>
                  setForm({ ...form, companyId: event.target.value })
                }
              >
                <option value="">No company</option>
                {companies.map((company) => (
                  <option key={company.id} value={company.id}>
                    {company.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              <span>Contact</span>
              <select
                value={form.contactId}
                onChange={(event) =>
                  setForm({ ...form, contactId: event.target.value })
                }
              >
                <option value="">No contact</option>
                {contacts.map((contact) => (
                  <option key={contact.id} value={contact.id}>
                    {contact.firstName} {contact.lastName}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <label className="field">
            <span>Deal</span>
            <select
              value={form.dealId}
              onChange={(event) =>
                setForm({ ...form, dealId: event.target.value })
              }
            >
              <option value="">No deal</option>
              {deals.map((deal) => (
                <option key={deal.id} value={deal.id}>
                  {deal.title}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>Notes</span>
            <textarea
              rows={4}
              value={form.body}
              onChange={(event) =>
                setForm({ ...form, body: event.target.value })
              }
            />
          </label>

          <FormError error={formError} />

          <div className="form-actions">
            <button
              type="button"
              className="button ghost"
              onClick={() => setFormOpen(false)}
            >
              Cancel
            </button>
            <button
              type="submit"
              className="button primary"
              disabled={saveMutation.isPending}
            >
              {saveMutation.isPending
                ? "Saving…"
                : editing
                  ? "Save changes"
                  : "Add activity"}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
