import { useMemo, useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { Company, Contact, User } from "@fullstack/shared";
import { api } from "../api/client";
import { useAuth } from "../auth/AuthContext";
import { EmptyState } from "../components/EmptyState";
import { FormError } from "../components/FormError";
import { Modal } from "../components/Modal";
import { PageHeader } from "../components/PageHeader";

interface ContactFormState {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  title: string;
  companyId: string;
  ownerId: string;
  notes: string;
}

const emptyForm: ContactFormState = {
  firstName: "",
  lastName: "",
  email: "",
  phone: "",
  title: "",
  companyId: "",
  ownerId: "",
  notes: "",
};

function toPayload(form: ContactFormState) {
  return {
    firstName: form.firstName.trim(),
    lastName: form.lastName.trim(),
    email: form.email.trim() || null,
    phone: form.phone.trim() || null,
    title: form.title.trim() || null,
    companyId: form.companyId || null,
    ownerId: form.ownerId || null,
    notes: form.notes.trim() || null,
  };
}

export function ContactsPage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Contact | null>(null);
  const [form, setForm] = useState<ContactFormState>(emptyForm);
  const [formError, setFormError] = useState<unknown>(null);

  const contactsQuery = useQuery({
    queryKey: ["contacts"],
    queryFn: async () => {
      const result = await api.get<{ contacts: Contact[] }>("/contacts");
      return result.contacts;
    },
  });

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
    mutationFn: async (values: ContactFormState) => {
      if (editing) {
        await api.put(`/contacts/${editing.id}`, toPayload(values));
      } else {
        await api.post("/contacts", toPayload(values));
      }
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["contacts"] });
      await queryClient.invalidateQueries({ queryKey: ["companies"] });
      await queryClient.invalidateQueries({ queryKey: ["dashboard"] });
      setFormOpen(false);
    },
    onError: (error) => setFormError(error),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/contacts/${id}`),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["contacts"] });
      await queryClient.invalidateQueries({ queryKey: ["companies"] });
      await queryClient.invalidateQueries({ queryKey: ["dashboard"] });
    },
  });

  const contacts = contactsQuery.data ?? [];
  const companies = companiesQuery.data ?? [];
  const users = usersQuery.data ?? [];

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) {
      return contacts;
    }
    return contacts.filter((contact) =>
      [
        contact.firstName,
        contact.lastName,
        contact.email,
        contact.title,
        contact.companyName,
      ]
        .filter(Boolean)
        .some((value) => value!.toLowerCase().includes(term)),
    );
  }, [contacts, search]);

  function openCreate() {
    setEditing(null);
    setForm({
      ...emptyForm,
      ownerId: user?.id ?? "",
      companyId: companies[0]?.id ?? "",
    });
    setFormError(null);
    setFormOpen(true);
  }

  function openEdit(contact: Contact) {
    setEditing(contact);
    setForm({
      firstName: contact.firstName,
      lastName: contact.lastName,
      email: contact.email ?? "",
      phone: contact.phone ?? "",
      title: contact.title ?? "",
      companyId: contact.companyId ?? "",
      ownerId: contact.ownerId ?? user?.id ?? "",
      notes: contact.notes ?? "",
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
        title="Contacts"
        subtitle="The people behind each account."
        action={
          <button type="button" className="button primary" onClick={openCreate}>
            Add contact
          </button>
        }
      />

      <div className="toolbar">
        <input
          className="search"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Search names, companies, titles, emails…"
          aria-label="Search contacts"
        />
        <span className="muted">
          {filtered.length} of {contacts.length}
        </span>
      </div>

      {contactsQuery.error && <FormError error={contactsQuery.error} />}

      {!contactsQuery.isLoading && contacts.length === 0 ? (
        <EmptyState
          title="No contacts yet"
          description="Add the people you talk to. Link them to a company so the whole team has context."
          action={
            <button type="button" className="button primary" onClick={openCreate}>
              Add your first contact
            </button>
          }
        />
      ) : (
        <div className="table-wrap panel">
          <table>
            <thead>
              <tr>
                <th>Name</th>
                <th>Title</th>
                <th>Company</th>
                <th>Email</th>
                <th>Phone</th>
                <th>Owner</th>
                <th className="actions-cell">Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((contact) => (
                <tr key={contact.id}>
                  <td>
                    <strong>
                      {contact.firstName} {contact.lastName}
                    </strong>
                  </td>
                  <td>{contact.title ?? "—"}</td>
                  <td>{contact.companyName ?? "—"}</td>
                  <td>
                    {contact.email ? (
                      <a href={`mailto:${contact.email}`}>{contact.email}</a>
                    ) : (
                      "—"
                    )}
                  </td>
                  <td>{contact.phone ?? "—"}</td>
                  <td>{contact.ownerName ?? "—"}</td>
                  <td className="actions-cell">
                    <button
                      type="button"
                      className="button small ghost"
                      onClick={() => openEdit(contact)}
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      className="button small danger"
                      onClick={() => {
                        if (
                          window.confirm(
                            `Delete ${contact.firstName} ${contact.lastName}?`,
                          )
                        ) {
                          deleteMutation.mutate(contact.id);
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
            <p className="muted table-empty">No contacts match “{search}”.</p>
          )}
        </div>
      )}

      <Modal
        open={formOpen}
        title={editing ? "Edit contact" : "Add contact"}
        onClose={() => setFormOpen(false)}
      >
        <form className="form" onSubmit={handleSubmit}>
          <div className="field-row">
            <label className="field">
              <span>First name *</span>
              <input
                value={form.firstName}
                onChange={(event) =>
                  setForm({ ...form, firstName: event.target.value })
                }
                required
                maxLength={80}
              />
            </label>
            <label className="field">
              <span>Last name *</span>
              <input
                value={form.lastName}
                onChange={(event) =>
                  setForm({ ...form, lastName: event.target.value })
                }
                required
                maxLength={80}
              />
            </label>
          </div>
          <div className="field-row">
            <label className="field">
              <span>Email</span>
              <input
                type="email"
                value={form.email}
                onChange={(event) =>
                  setForm({ ...form, email: event.target.value })
                }
              />
            </label>
            <label className="field">
              <span>Phone</span>
              <input
                value={form.phone}
                onChange={(event) =>
                  setForm({ ...form, phone: event.target.value })
                }
              />
            </label>
          </div>
          <div className="field-row">
            <label className="field">
              <span>Job title</span>
              <input
                value={form.title}
                onChange={(event) =>
                  setForm({ ...form, title: event.target.value })
                }
              />
            </label>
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
          </div>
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
                  : "Add contact"}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
