import { useMemo, useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  DEAL_STAGES,
  DEAL_STAGE_LABELS,
  type Company,
  type Contact,
  type Deal,
  type DealStage,
  type User,
} from "@fullstack/shared";
import { api } from "../api/client";
import { useAuth } from "../auth/AuthContext";
import { EmptyState } from "../components/EmptyState";
import { FormError } from "../components/FormError";
import { Modal } from "../components/Modal";
import { PageHeader } from "../components/PageHeader";
import { formatCurrency, formatDate } from "../lib/format";

type StageFilter = DealStage | "all";

interface DealFormState {
  title: string;
  companyId: string;
  contactId: string;
  value: string;
  currency: string;
  stage: DealStage;
  expectedCloseDate: string;
  ownerId: string;
  notes: string;
}

const emptyForm: DealFormState = {
  title: "",
  companyId: "",
  contactId: "",
  value: "",
  currency: "USD",
  stage: "lead",
  expectedCloseDate: "",
  ownerId: "",
  notes: "",
};

function toPayload(form: DealFormState) {
  const amount = Number(form.value.replace(",", "."));
  return {
    title: form.title.trim(),
    companyId: form.companyId || null,
    contactId: form.contactId || null,
    valueCents: Number.isFinite(amount) ? Math.round(amount * 100) : 0,
    currency: form.currency,
    stage: form.stage,
    expectedCloseDate: form.expectedCloseDate || null,
    ownerId: form.ownerId || null,
    notes: form.notes.trim() || null,
  };
}

const currencies = ["USD", "EUR", "GBP", "PKR", "AED", "INR", "CAD", "AUD"];

export function DealsPage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [stageFilter, setStageFilter] = useState<StageFilter>("all");
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Deal | null>(null);
  const [form, setForm] = useState<DealFormState>(emptyForm);
  const [formError, setFormError] = useState<unknown>(null);

  const dealsQuery = useQuery({
    queryKey: ["deals"],
    queryFn: async () => {
      const result = await api.get<{ deals: Deal[] }>("/deals");
      return result.deals;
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

  const usersQuery = useQuery({
    queryKey: ["users"],
    queryFn: async () => {
      const result = await api.get<{ users: User[] }>("/users");
      return result.users;
    },
  });

  const invalidate = async () => {
    await queryClient.invalidateQueries({ queryKey: ["deals"] });
    await queryClient.invalidateQueries({ queryKey: ["dashboard"] });
    await queryClient.invalidateQueries({ queryKey: ["companies"] });
    await queryClient.invalidateQueries({ queryKey: ["contacts"] });
  };

  const saveMutation = useMutation({
    mutationFn: async (values: DealFormState) => {
      if (editing) {
        await api.put(`/deals/${editing.id}`, toPayload(values));
      } else {
        await api.post("/deals", toPayload(values));
      }
    },
    onSuccess: async () => {
      await invalidate();
      setFormOpen(false);
    },
    onError: (error) => setFormError(error),
  });

  const stageMutation = useMutation({
    mutationFn: async ({ deal, stage }: { deal: Deal; stage: DealStage }) => {
      await api.put(`/deals/${deal.id}`, {
        title: deal.title,
        companyId: deal.companyId,
        contactId: deal.contactId,
        valueCents: deal.valueCents,
        currency: deal.currency,
        stage,
        expectedCloseDate: deal.expectedCloseDate,
        ownerId: deal.ownerId,
        notes: deal.notes,
      });
    },
    onSuccess: invalidate,
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/deals/${id}`),
    onSuccess: invalidate,
  });

  const deals = dealsQuery.data ?? [];
  const companies = companiesQuery.data ?? [];
  const contacts = contactsQuery.data ?? [];
  const users = usersQuery.data ?? [];

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    return deals.filter((deal) => {
      const matchesStage =
        stageFilter === "all" || deal.stage === stageFilter;
      const matchesTerm =
        !term ||
        [deal.title, deal.companyName, deal.contactName]
          .filter(Boolean)
          .some((value) => value!.toLowerCase().includes(term));
      return matchesStage && matchesTerm;
    });
  }, [deals, search, stageFilter]);

  const openValue = deals
    .filter((deal) =>
      ["lead", "qualified", "proposal"].includes(deal.stage),
    )
    .reduce((sum, deal) => sum + deal.valueCents, 0);

  function openCreate() {
    setEditing(null);
    setForm({
      ...emptyForm,
      ownerId: user?.id ?? "",
      companyId: companies[0]?.id ?? "",
      contactId: contacts[0]?.id ?? "",
    });
    setFormError(null);
    setFormOpen(true);
  }

  function openEdit(deal: Deal) {
    setEditing(deal);
    setForm({
      title: deal.title,
      companyId: deal.companyId ?? "",
      contactId: deal.contactId ?? "",
      value: (deal.valueCents / 100).toString(),
      currency: deal.currency,
      stage: deal.stage,
      expectedCloseDate: deal.expectedCloseDate ?? "",
      ownerId: deal.ownerId ?? user?.id ?? "",
      notes: deal.notes ?? "",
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
        title="Deals"
        subtitle={`Open pipeline: ${formatCurrency(openValue)}`}
        action={
          <button type="button" className="button primary" onClick={openCreate}>
            Add deal
          </button>
        }
      />

      <div className="toolbar">
        <input
          className="search"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Search deals, companies, contacts…"
          aria-label="Search deals"
        />
        <span className="muted">
          {filtered.length} of {deals.length}
        </span>
      </div>

      <div className="tabs">
        <button
          type="button"
          className={stageFilter === "all" ? "tab active" : "tab"}
          onClick={() => setStageFilter("all")}
        >
          All
        </button>
        {DEAL_STAGES.map((stage) => (
          <button
            key={stage}
            type="button"
            className={stageFilter === stage ? "tab active" : "tab"}
            onClick={() => setStageFilter(stage)}
          >
            {DEAL_STAGE_LABELS[stage]}
          </button>
        ))}
      </div>

      {dealsQuery.error && <FormError error={dealsQuery.error} />}

      {!dealsQuery.isLoading && deals.length === 0 ? (
        <EmptyState
          title="No deals yet"
          description="Track each opportunity from lead to won, with a value and expected close date."
          action={
            <button type="button" className="button primary" onClick={openCreate}>
              Add your first deal
            </button>
          }
        />
      ) : (
        <div className="table-wrap panel">
          <table>
            <thead>
              <tr>
                <th>Deal</th>
                <th>Company</th>
                <th>Contact</th>
                <th>Value</th>
                <th>Stage</th>
                <th>Close date</th>
                <th>Owner</th>
                <th className="actions-cell">Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((deal) => (
                <tr key={deal.id}>
                  <td>
                    <strong>{deal.title}</strong>
                  </td>
                  <td>{deal.companyName ?? "—"}</td>
                  <td>{deal.contactName ?? "—"}</td>
                  <td>{formatCurrency(deal.valueCents, deal.currency)}</td>
                  <td>
                    <select
                      className={`stage-select stage-${deal.stage}`}
                      value={deal.stage}
                      onChange={(event) =>
                        stageMutation.mutate({
                          deal,
                          stage: event.target.value as DealStage,
                        })
                      }
                      aria-label={`Stage for ${deal.title}`}
                    >
                      {DEAL_STAGES.map((stage) => (
                        <option key={stage} value={stage}>
                          {DEAL_STAGE_LABELS[stage]}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td>{formatDate(deal.expectedCloseDate)}</td>
                  <td>{deal.ownerName ?? "—"}</td>
                  <td className="actions-cell">
                    <button
                      type="button"
                      className="button small ghost"
                      onClick={() => openEdit(deal)}
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      className="button small danger"
                      onClick={() => {
                        if (window.confirm(`Delete deal “${deal.title}”?`)) {
                          deleteMutation.mutate(deal.id);
                        }
                      }}
                    >
                      Delete
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {filtered.length === 0 && (
            <p className="muted table-empty">No deals match this filter.</p>
          )}
        </div>
      )}

      <Modal
        open={formOpen}
        title={editing ? "Edit deal" : "Add deal"}
        onClose={() => setFormOpen(false)}
      >
        <form className="form" onSubmit={handleSubmit}>
          <label className="field">
            <span>Deal title *</span>
            <input
              value={form.title}
              onChange={(event) =>
                setForm({ ...form, title: event.target.value })
              }
              required
              maxLength={160}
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
                    {contact.companyName ? ` — ${contact.companyName}` : ""}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <div className="field-row three">
            <label className="field">
              <span>Value</span>
              <input
                type="number"
                min="0"
                step="0.01"
                value={form.value}
                onChange={(event) =>
                  setForm({ ...form, value: event.target.value })
                }
                placeholder="0.00"
              />
            </label>
            <label className="field">
              <span>Currency</span>
              <select
                value={form.currency}
                onChange={(event) =>
                  setForm({ ...form, currency: event.target.value })
                }
              >
                {currencies.map((currency) => (
                  <option key={currency} value={currency}>
                    {currency}
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              <span>Stage</span>
              <select
                value={form.stage}
                onChange={(event) =>
                  setForm({ ...form, stage: event.target.value as DealStage })
                }
              >
                {DEAL_STAGES.map((stage) => (
                  <option key={stage} value={stage}>
                    {DEAL_STAGE_LABELS[stage]}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <div className="field-row">
            <label className="field">
              <span>Expected close date</span>
              <input
                type="date"
                value={form.expectedCloseDate}
                onChange={(event) =>
                  setForm({ ...form, expectedCloseDate: event.target.value })
                }
              />
            </label>
            <label className="field">
              <span>Owner</span>
              <select
                value={form.ownerId}
                onChange={(event) =>
                  setForm({ ...form, ownerId: event.target.value })
                }
              >
                {users.map((teamUser) => (
                  <option key={teamUser.id} value={teamUser.id}>
                    {teamUser.name}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <label className="field">
            <span>Notes</span>
            <textarea
              rows={4}
              value={form.notes}
              onChange={(event) =>
                setForm({ ...form, notes: event.target.value })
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
                  : "Add deal"}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
