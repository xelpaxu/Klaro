"use client";

import { useState, type FormEvent } from "react";
import { servicePausedMessage } from "@/lib/service-messages";
import styles from "./moderation.module.css";

const endpoint = "/api/moderation/session";

export function ModeratorSignInForm() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function signIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    setBusy(true);
    setError("");
    try {
      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: fields.get("username"), password: fields.get("password") }),
      });
      if (response.ok) {
        window.location.replace("/moderation");
        return;
      }
      const failure = await response.json().catch(() => null);
      setError(failure?.error === "service_paused" ? servicePausedMessage :
        response.status === 401 ? "Sign-in failed. Check your credentials or try again in a few minutes." :
        response.status === 429 ? "Too many sign-in attempts. Try again in a minute." : "Moderator sign-in is unavailable. Try again.");
    } catch {
      setError("Moderator sign-in is unavailable. Try again.");
    }
    setBusy(false);
  }

  return (
    <form method="post" action={endpoint} onSubmit={signIn} className={styles.authForm}>
      <label>Username
        <input className="klaro-field" name="username" autoComplete="username" autoCapitalize="none"
          minLength={3} maxLength={32} required />
      </label>
      <label>Password
        <input className="klaro-field" name="password" type="password" autoComplete="current-password"
          maxLength={256} required />
      </label>
      {error && <p role="alert">{error}</p>}
      <button className="klaro-primary" type="submit" disabled={busy}>{busy ? "Signing in…" : "Sign in"}</button>
    </form>
  );
}

export function ModeratorSignOut() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);

  async function signOut() {
    setBusy(true);
    setError(false);
    const result = await fetch(endpoint, { method: "DELETE" }).catch(() => null);
    if (result?.ok) {
      window.location.replace("/moderation/sign-in");
      return;
    }
    setError(true);
    setBusy(false);
  }

  return (
    <div>
      <button type="button" onClick={signOut} disabled={busy}>{busy ? "Signing out…" : "Sign out"}</button>
      {error && <p role="alert">Sign-out failed. Try again.</p>}
    </div>
  );
}
