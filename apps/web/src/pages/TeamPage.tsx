import { useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { User, UserRole } from "@fullstack/shared";
import { api } from "../api/client";
import { useAuth } from "../auth/AuthContext";
import { EmptyState } from "../components/EmptyState";
import { FormError } from "../components/FormError";
import { Modal } from "../components/Modal";
import { PageHeader } from "../components/PageHeader";
import { formatDate, initials } from "../lib/format";

interface MemberFormState {
  name: string;
  email: string;
  password: string;
  role: UserRole;
}

const emptyForm: MemberFormState = {
  name: "",
  email: "",
  password: "",
  role: "member",
};

interface PasswordFormState {
  password: string;
}

export function TeamPage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [memberOpen, setMemberOpen] = useState(false);
  const [form, setForm] = useState<MemberFormState>(emptyForm);
  const [formError, setFormError] = useState<unknown>(null);
  const [passwordTarget, setPasswordTarget] = useState<User | null>(null);
  const [passwordForm, setPasswordForm] = useState<PasswordFormState>({
    password: "",
  });
  const [passwordError, setPasswordError] = useState<unknown>(null);

  const usersQuery = useQuery({
    queryKey: ["users"],
    queryFn: async () => {
      const result = await api.get<{ users: User[] }>("/users");
      return result.users;
    },
  });

  const invalidate = async () => {
    await queryClient.invalidateQueries({ queryKey: ["users"] });
  };

  const createMutation = useMutation({
    mutationFn: async (values: MemberFormState) => {
      await api.post("/users", {
        name: values.name.trim(),
        email: values.email.trim(),
        password: values.password,
        role: values.role,
      });
    },
    onSuccess: async () => {
      await invalidate();
      setMemberOpen(false);
      setForm(emptyForm);
    },
    onError: (error) => setFormError(error),
  });

  const updateMutation = useMutation({
    mutationFn: (payload: {
      id: string;
      role?: UserRole;
      isActive?: boolean;
    }) => api.patch(`/users/${payload.id}`, payload),
    onSuccess: invalidate,
  });

  const passwordMutation = useMutation({
    mutationFn: (payload: { id: string; password: string }) =>
      api.patch(`/users/${payload.id}`, { password: payload.password }),
    onSuccess: async () => {
      await invalidate();
      setPasswordTarget(null);
      setPasswordForm({ password: "" });
    },
    onError: (error) => setPasswordError(error),
  });

  const users = usersQuery.data ?? [];
  const activeAdmins = users.filter(
    (member) => member.role === "admin" && member.isActive,
  ).length;

  function openCreate() {
    setForm(emptyForm);
    setFormError(null);
    setMemberOpen(true);
  }

  function handleCreate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);
    createMutation.mutate(form);
  }

  function handlePasswordReset(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPasswordError(null);
    if (passwordTarget) {
      passwordMutation.mutate({
        id: passwordTarget.id,
        password: passwordForm.password,
      });
    }
  }

  function isLastActiveAdmin(member: User): boolean {
    return (
      member.role === "admin" &&
      member.isActive &&
      activeAdmins <= 1 &&
      member.id !== user?.id
    );
  }

  return (
    <div className="page">
      <PageHeader
        title="Team"
        subtitle="Manage who can sign in and what they can do."
        action={
          <button type="button" className="button primary" onClick={openCreate}>
            Add member
          </button>
        }
      />

      {usersQuery.error && <FormError error={usersQuery.error} />}

      {!usersQuery.isLoading && users.length === 0 ? (
        <EmptyState
          title="No team members yet"
          description="Invite teammates so the whole team shares the same pipeline."
        />
      ) : (
        <div className="table-wrap panel">
          <table>
            <thead>
              <tr>
                <th>Member</th>
                <th>Email</th>
                <th>Role</th>
                <th>Status</th>
                <th>Joined</th>
                <th className="actions-cell">Actions</th>
              </tr>
            </thead>
            <tbody>
              {users.map((member) => {
                const isSelf = member.id === user?.id;
                const lastAdmin = isLastActiveAdmin(member);

                return (
                  <tr key={member.id}>
                    <td>
                      <div className="member-cell">
                        <div className="avatar small">
                          {initials(member.name)}
                        </div>
                        <strong>
                          {member.name}
                          {isSelf && <span className="you-tag">You</span>}
                        </strong>
                      </div>
                    </td>
                    <td>{member.email}</td>
                    <td>
                      <select
                        className="role-select"
                        value={member.role}
                        disabled={isSelf || lastAdmin}
                        onChange={(event) =>
                          updateMutation.mutate({
                            id: member.id,
                            role: event.target.value as UserRole,
                          })
                        }
                        aria-label={`Role for ${member.name}`}
                      >
                        <option value="admin">Administrator</option>
                        <option value="member">Member</option>
                      </select>
                    </td>
                    <td>
                      <span
                        className={
                          member.isActive
                            ? "badge status-active"
                            : "badge status-inactive"
                        }
                      >
                        {member.isActive ? "Active" : "Disabled"}
                      </span>
                    </td>
                    <td>{formatDate(member.createdAt)}</td>
                    <td className="actions-cell">
                      <button
                        type="button"
                        className="button small ghost"
                        onClick={() => {
                          setPasswordTarget(member);
                          setPasswordForm({ password: "" });
                          setPasswordError(null);
                        }}
                      >
                        Reset password
                      </button>
                      <button
                        type="button"
                        className={`button small ${
                          member.isActive ? "danger" : "ghost"
                        }`}
                        disabled={isSelf || lastAdmin}
                        onClick={() =>
                          updateMutation.mutate({
                            id: member.id,
                            isActive: !member.isActive,
                          })
                        }
                      >
                        {member.isActive ? "Disable" : "Enable"}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <p className="muted footnote">
        At least one active administrator is required. You cannot disable or
        demote your own account here.
      </p>

      <Modal
        open={memberOpen}
        title="Add team member"
        onClose={() => setMemberOpen(false)}
      >
        <form className="form" onSubmit={handleCreate}>
          <label className="field">
            <span>Full name *</span>
            <input
              value={form.name}
              onChange={(event) =>
                setForm({ ...form, name: event.target.value })
              }
              required
              maxLength={120}
              autoComplete="name"
            />
          </label>
          <label className="field">
            <span>Email *</span>
            <input
              type="email"
              value={form.email}
              onChange={(event) =>
                setForm({ ...form, email: event.target.value })
              }
              required
              autoComplete="email"
            />
          </label>
          <div className="field-row">
            <label className="field">
              <span>Temporary password *</span>
              <input
                type="text"
                value={form.password}
                onChange={(event) =>
                  setForm({ ...form, password: event.target.value })
                }
                required
                minLength={10}
                autoComplete="new-password"
                placeholder="At least 10 characters"
              />
            </label>
            <label className="field">
              <span>Role</span>
              <select
                value={form.role}
                onChange={(event) =>
                  setForm({ ...form, role: event.target.value as UserRole })
                }
              >
                <option value="member">Member</option>
                <option value="admin">Administrator</option>
              </select>
            </label>
          </div>
          <p className="muted small-note">
            Share the temporary password with your teammate and ask them to
            change it from Settings after signing in.
          </p>

          <FormError error={formError} />

          <div className="form-actions">
            <button
              type="button"
              className="button ghost"
              onClick={() => setMemberOpen(false)}
            >
              Cancel
            </button>
            <button
              type="submit"
              className="button primary"
              disabled={createMutation.isPending}
            >
              {createMutation.isPending ? "Adding…" : "Add member"}
            </button>
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(passwordTarget)}
        title={
          passwordTarget ? `Reset password for ${passwordTarget.name}` : "Reset"
        }
        onClose={() => setPasswordTarget(null)}
      >
        <form className="form" onSubmit={handlePasswordReset}>
          <label className="field">
            <span>New password *</span>
            <input
              type="text"
              value={passwordForm.password}
              onChange={(event) =>
                setPasswordForm({ password: event.target.value })
              }
              required
              minLength={10}
              autoComplete="new-password"
              placeholder="At least 10 characters"
            />
          </label>
          <p className="muted small-note">
            This signs the member out everywhere and requires the new password
            on their next sign-in.
          </p>

          <FormError error={passwordError} />

          <div className="form-actions">
            <button
              type="button"
              className="button ghost"
              onClick={() => setPasswordTarget(null)}
            >
              Cancel
            </button>
            <button
              type="submit"
              className="button primary"
              disabled={passwordMutation.isPending}
            >
              {passwordMutation.isPending ? "Updating…" : "Reset password"}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
