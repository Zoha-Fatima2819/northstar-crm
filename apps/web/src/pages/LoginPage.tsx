import { useState, type FormEvent } from "react";
import { useAuth } from "../auth/AuthContext";
import { FormError } from "../components/FormError";

type Mode = "login" | "register";

export function LoginPage() {
  const { needsSetup, login, register } = useAuth();
  const [mode, setMode] = useState<Mode>(needsSetup ? "register" : "login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [inviteCode, setInviteCode] = useState("");
  const [error, setError] = useState<unknown>(null);
  const [pending, setPending] = useState(false);

  const isRegister = mode === "register";

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError(null);

    try {
      if (isRegister) {
        await register({
          name,
          email,
          password,
          inviteCode: needsSetup ? undefined : inviteCode,
        });
      } else {
        await login({ email, password });
      }
    } catch (submitError) {
      setError(submitError);
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="auth-page">
      <section className="auth-hero">
        <div className="brand brand-large">
          <span className="brand-mark">◆</span>
          Northstar CRM
        </div>
        <h1>Keep the whole team on the same page.</h1>
        <p>
          Companies, contacts, deals, and follow-ups in one place. Built for
          small teams that would rather sell than manage spreadsheets.
        </p>
        <ul className="auth-points">
          <li>Shared pipeline with clear stages</li>
          <li>Follow-ups that do not get lost</li>
          <li>Private, self-hosted, and yours</li>
        </ul>
      </section>

      <section className="auth-card">
        <h2>
          {needsSetup
            ? "Create the owner account"
            : isRegister
              ? "Join your team"
              : "Welcome back"}
        </h2>
        <p className="muted">
          {needsSetup
            ? "This is the first account, so it becomes the administrator."
            : isRegister
              ? "You need an invite code from an administrator."
              : "Sign in to continue to your workspace."}
        </p>

        <form onSubmit={handleSubmit} className="form">
          {isRegister && (
            <label className="field">
              <span>Full name</span>
              <input
                value={name}
                onChange={(event) => setName(event.target.value)}
                required
                autoComplete="name"
                placeholder="Jane Doe"
              />
            </label>
          )}

          <label className="field">
            <span>Email</span>
            <input
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              required
              autoComplete="email"
              placeholder="you@company.com"
            />
          </label>

          <label className="field">
            <span>Password</span>
            <input
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              required
              minLength={isRegister ? 10 : undefined}
              autoComplete={isRegister ? "new-password" : "current-password"}
              placeholder={isRegister ? "At least 10 characters" : "Your password"}
            />
          </label>

          {isRegister && !needsSetup && (
            <label className="field">
              <span>Invite code</span>
              <input
                value={inviteCode}
                onChange={(event) => setInviteCode(event.target.value)}
                required
                autoComplete="off"
                placeholder="Provided by your administrator"
              />
            </label>
          )}

          <FormError error={error} />

          <button type="submit" className="button primary full" disabled={pending}>
            {pending
              ? "Please wait…"
              : needsSetup
                ? "Create workspace"
                : isRegister
                  ? "Create account"
                  : "Sign in"}
          </button>
        </form>

        {!needsSetup && (
          <button
            type="button"
            className="link-button"
            onClick={() => {
              setMode(isRegister ? "login" : "register");
              setError(null);
            }}
          >
            {isRegister
              ? "Already have an account? Sign in"
              : "Have an invite code? Create an account"}
          </button>
        )}
      </section>
    </div>
  );
}
