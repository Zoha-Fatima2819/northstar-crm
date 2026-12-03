import { useMemo, useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { Company, User } from "@fullstack/shared";
import { api } from "../api/client";
import { useAuth } from "../auth/AuthContext";
import { EmptyState } from "../components/EmptyState";
import { FormError } from "../components/FormError";
import { Modal } from "../components/Modal";
import { PageHeader } from "../components/PageHeader";
import { formatCurrency } from "../lib/format";

interface CompanyFormState {
  name: string;
  website: string;
  industry: string;
  phone: string;
  notes: string;
  ownerId: string;
}

const emptyForm: CompanyFormState = {
  name: "",
  website: "",
  industry: "",
  phone: "",
  notes: "",
  ownerId: "",
};

function toPayload(form: CompanyFormState) {
  return {
    name: form.name.trim(),
    website: form.website.trim() || null,
    industry: form.industry.trim() || null,
    phone: form.phone.trim() || null,
    notes: form.notes.trim() || null,
    ownerId: form.ownerId || null,
  };
}

export function CompaniesPage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Company | null>(null);
  const [form, setForm] = useState<CompanyFormState>(emptyForm);
  const [formError, setFormError] = useState<unknown>(null);

  const companiesQuery = useQuery({
    queryKey: ["companies"],
    queryFn: async () => {
      const result = await api.get<{ companies: Company[] }>("/companies");
      return result.companies;
    },
  });

  const usersQuery = useQuery({
    queryKey: ["users"],
    queryFn: async () => {
      const result = await api.get<{ users: User[] }>("/users");
      return result.users;
    },
  });

  const saveMutation = useMutation({
    mutationFn: async (values: CompanyFormState) => {
      if (editing) {
        await api.put(`/companies/${editing.id}`, toPayload(values));
      } else {
        await api.post("/companies", toPayload(values));
      }
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["companies"] });
      await queryClient.invalidateQueries({ queryKey: ["dashboard"] });
      setFormOpen(false);
    },
    onError: (error) => setFormError(error),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/companies/${id}`),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["companies"] });
      await queryClient.invalidateQueries({ queryKey: ["dashboard"] });
    },
  });

  const companies = companiesQuery.data ?? [];
  const users = usersQuery.data ?? [];

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) {
      return companies;
    }
    return companies.filter((company) =>
      [company.name, company.industry, company.website]
        .filter(Boolean)
        .some((value) => value!.toLowerCase().includes(term)),
    );
  }, [companies, search]);

  function openCreate() {
    setEditing(null);
    setForm({ ...emptyForm, ownerId: user?.id ?? "" });
    setFormError(null);
    setFormOpen(true);
  }

  function openEdit(company: Company) {
    setEditing(company);
    setForm({
      name: company.name,
      website: company.website ?? "",
      industry: company.industry ?? "",
      phone: company.phone ?? "",
      notes: company.notes ?? "",
      ownerId: company.ownerId ?? user?.id ?? "",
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
        title="Companies"
        subtitle="The accounts your team is working with."
        action={
          <button type="button" className="button primary" onClick={openCreate}>
            Add company
          </button>
        }
      />

      <div className="toolbar">
        <input
          className="search"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Search companies, industries, websites…"
          aria-label="Search companies"
        />
        <span className="muted">
          {filtered.length} of {companies.length}
        </span>
      </div>

      {companiesQuery.error && <FormError error={companiesQuery.error} />}

      {!companiesQuery.isLoading && companies.length === 0 ? (
        <EmptyState
          title="No companies yet"
          description="Add the accounts you are selling to. Contacts and deals attach to companies."
          action={
            <button type="button" className="button primary" onClick={openCreate}>
              Add your first company
            </button>
          }
        />
      ) : (
        <div className="table-wrap panel">
          <table>
            <thead>
              <tr>
                <th>Company</th>
                <th>Industry</th>
                <th>Contacts</th>
                <th>Open pipeline</th>
                <th>Owner</th>
                <th className="actions-cell">Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((company) => (
                <tr key={company.id}>
                  <td>
                    <strong>{company.name}</strong>
                    {company.website && (
                      <a
                        className="cell-sub"
                        href={
                          company.website.startsWith("http")
                            ? company.website
                            : `https://${company.website}`
                        }
                        target="_blank"
                        rel="noreferrer"
                      >
                        {company.website}
                      </a>
                    )}
                  </td>
                  <td>{company.industry ?? "—"}</td>
                  <td>{company.contactCount}</td>
                  <td>{formatCurrency(company.openDealValueCents)}</td>
                  <td>{company.ownerName ?? "—"}</td>
                  <td className="actions-cell">
                    <button
                      type="button"
                      className="button small ghost"
                      onClick={() => openEdit(company)}
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      className="button small danger"
                      onClick={() => {
                        if (
                          window.confirm(
                            `Delete ${company.name}? Contacts and deals will be unlinked.`,
                          )
                        ) {
                          deleteMutation.mutate(company.id);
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
            <p className="muted table-empty">No companies match “{search}”.</p>
          )}
        </div>
      )}

      <Modal
        open={formOpen}
        title={editing ? "Edit company" : "Add company"}
        onClose={() => setFormOpen(false)}
      >
        <form className="form" onSubmit={handleSubmit}>
          <label className="field">
            <span>Company name *</span>
            <input
              value={form.name}
              onChange={(event) =>
                setForm({ ...form, name: event.target.value })
              }
              required
              maxLength={160}
            />
          </label>
          <div className="field-row">
            <label className="field">
              <span>Website</span>
              <input
                value={form.website}
                onChange={(event) =>
                  setForm({ ...form, website: event.target.value })
                }
                placeholder="acme.com"
              />
            </label>
            <label className="field">
              <span>Industry</span>
              <input
                value={form.industry}
                onChange={(event) =>
                  setForm({ ...form, industry: event.target.value })
                }
              />
            </label>
          </div>
          <div className="field-row">
            <label className="field">
              <span>Phone</span>
              <input
                value={form.phone}
                onChange={(event) =>
                  setForm({ ...form, phone: event.target.value })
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
                  : "Add company"}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
