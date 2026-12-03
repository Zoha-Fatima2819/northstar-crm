import { useState, type FormEvent } from "react";
import { useMutation } from "@tanstack/react-query";
import type { SessionUser } from "@fullstack/shared";
import { api } from "../api/client";
import { useAuth } from "../auth/AuthContext";
import { FormError } from "../components/FormError";
import { PageHeader } from "../components/PageHeader";

export function SettingsPage() {
  const { user, setUser } = useAuth();
  const [name, setName] = useState(user?.name ?? "");
  const [profileError, setProfileError] = useState<unknown>(null);
  const [profileSaved, setProfileSaved] = useState(false);

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [passwordError, setPasswordError] = useState<unknown>(null);
  const [passwordSaved, setPasswordSaved] = useState(false);

  const profileMutation = useMutation({
    mutationFn: (nextName: string) =>
      api.put<{ user: SessionUser }>("/auth/profile", { name: nextName }),
    onSuccess: (result) => {
      setUser(result.user);
      setProfileSaved(true);
    },
    onError: (error) => setProfileError(error),
  });

  const passwordMutation = useMutation({
    mutationFn: () =>
      api.post("/auth/change-password", {
        currentPassword,
        newPassword,
      }),
    onSuccess: () => {
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setPasswordSaved(true);
    },
    onError: (error) => setPasswordError(error),
  });

  function handleProfileSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setProfileError(null);
    setProfileSaved(false);
    profileMutation.mutate(name.trim());
  }

  function handlePasswordSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPasswordError(null);
    setPasswordSaved(false);

    if (newPassword !== confirmPassword) {
      setPasswordError(new Error("New passwords do not match"));
      return;
    }

    passwordMutation.mutate();
  }

  if (!user) {
    return null;
  }

  return (
    <div className="page narrow">
      <PageHeader
        title="Settings"
        subtitle="Update your profile and password."
      />

      <section className="panel settings-panel">
        <div className="panel-header">
          <h2>Profile</h2>
        </div>
        <form className="form" onSubmit={handleProfileSubmit}>
          <label className="field">
            <span>Full name</span>
            <input
              value={name}
              onChange={(event) => setName(event.target.value)}
              required
              maxLength={120}
              autoComplete="name"
            />
          </label>
          <label className="field">
            <span>Email</span>
            <input value={user.email} readOnly disabled />
          </label>
          <p className="muted small-note">
            Email addresses are managed by an administrator from the Team page.
          </p>

          {profileSaved && (
            <p className="form-success" role="status">
              Profile updated.
            </p>
          )}
          <FormError error={profileError} />

          <div className="form-actions">
            <button
              type="submit"
              className="button primary"
              disabled={profileMutation.isPending || name.trim() === user.name}
            >
              {profileMutation.isPending ? "Saving…" : "Save profile"}
            </button>
          </div>
        </form>
      </section>

      <section className="panel settings-panel">
        <div className="panel-header">
          <h2>Password</h2>
        </div>
        <form className="form" onSubmit={handlePasswordSubmit}>
          <label className="field">
            <span>Current password</span>
            <input
              type="password"
              value={currentPassword}
              onChange={(event) => setCurrentPassword(event.target.value)}
              required
              autoComplete="current-password"
            />
          </label>
          <div className="field-row">
            <label className="field">
              <span>New password</span>
              <input
                type="password"
                value={newPassword}
                onChange={(event) => setNewPassword(event.target.value)}
                required
                minLength={10}
                autoComplete="new-password"
                placeholder="At least 10 characters"
              />
            </label>
            <label className="field">
              <span>Confirm new password</span>
              <input
                type="password"
                value={confirmPassword}
                onChange={(event) => setConfirmPassword(event.target.value)}
                required
                minLength={10}
                autoComplete="new-password"
              />
            </label>
          </div>
          <p className="muted small-note">
            Changing your password signs out any other devices.
          </p>

          {passwordSaved && (
            <p className="form-success" role="status">
              Password updated.
            </p>
          )}
          <FormError error={passwordError} />

          <div className="form-actions">
            <button
              type="submit"
              className="button primary"
              disabled={passwordMutation.isPending}
            >
              {passwordMutation.isPending ? "Updating…" : "Change password"}
            </button>
          </div>
        </form>
      </section>

      <section className="panel settings-panel">
        <div className="panel-header">
          <h2>Account</h2>
        </div>
        <dl className="detail-list">
          <div>
            <dt>Role</dt>
            <dd>{user.role === "admin" ? "Administrator" : "Member"}</dd>
          </div>
          <div>
            <dt>Account ID</dt>
            <dd>
              <code>{user.id}</code>
            </dd>
          </div>
        </dl>
      </section>
    </div>
  );
}
