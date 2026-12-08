"use client";

import { useEffect, useState, type FormEvent } from "react";
import styles from "./admin.module.css";

const modes = {
  online: { label: "Online", details: "Chat, AI triage, payment checks, and reports run normally." },
  ai_off: { label: "AI off", details: "Payment checks and manual reporting stay available. New Gemini requests are blocked." },
  paused: { label: "Paused", details: "Klaro and marketplace API requests return a maintenance response. You can resume service here." },
};

type Mode = keyof typeof modes;
type ServiceStatus = { mode: Mode; updatedAt: string };
type OperatorState = { status: "loading" | "signed_out" | "unavailable" } | { status: "ready"; service: ServiceStatus };

export default function AdminConsole() {
  const [operator, setOperator] = useState<OperatorState>({ status: "loading" });
  const [selected, setSelected] = useState<Mode>("online");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [revision, refresh] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    fetch("/admin/service", { signal: controller.signal, cache: "no-store" }).then(async (response) => {
      if (response.status === 401) {
        if (!controller.signal.aborted) setOperator({ status: "signed_out" });
        return;
      }
      if (!response.ok) throw new Error("Service controls unavailable.");
      const service: ServiceStatus = await response.json();
      if (!controller.signal.aborted) {
        setSelected(service.mode);
        setOperator({ status: "ready", service });
      }
    }).catch(() => {
      if (!controller.signal.aborted) setOperator({ status: "unavailable" });
    });
    return () => controller.abort();
  }, [revision]);

  function reloadStatus() {
    setOperator({ status: "loading" });
    refresh((value) => value + 1);
  }

  async function signIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const fields = new FormData(form);
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/admin/session", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: fields.get("username"), password: fields.get("password") }),
      });
      if (response.ok) {
        form.reset();
        reloadStatus();
      } else {
        setError(response.status === 401 ? "Sign-in failed. Check your moderator credentials." :
          response.status === 429 ? "Too many attempts. Try again in a minute." : "Sign-in is unavailable. Try again.");
      }
    } catch {
      setError("Sign-in is unavailable. Try again.");
    } finally {
      setBusy(false);
    }
  }

  async function saveMode(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (operator.status !== "ready" || selected === operator.service.mode) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const response = await fetch("/admin/service", {
        method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ mode: selected }),
      });
      if (response.status === 401) {
        setOperator({ status: "signed_out" });
        setError("Your session expired. Sign in again.");
      } else if (response.ok) {
        const service: ServiceStatus = await response.json();
        setOperator({ status: "ready", service });
        setSelected(service.mode);
        setNotice(`Service mode changed to ${modes[service.mode].label}.`);
      } else {
        setError("Couldn’t confirm the change. Refresh the status before retrying.");
      }
    } catch {
      setError("Couldn’t confirm the change. Refresh the status before retrying.");
    } finally {
      setBusy(false);
    }
  }

  async function signOut() {
    setBusy(true);
    setError("");
    const response = await fetch("/admin/session", { method: "DELETE" }).catch(() => null);
    if (response?.ok) {
      setNotice("");
      setOperator({ status: "signed_out" });
    } else {
      setError("Sign-out is unavailable. Try again.");
    }
    setBusy(false);
  }

  return (
    <div className={styles.workspace}>
      <header className={styles.header}>
        <strong>Klaro API</strong>
        {operator.status === "ready" && <button type="button" disabled={busy} onClick={signOut}>Sign out</button>}
      </header>
      <main className={styles.main}>
        <h1>{operator.status === "signed_out" ? "Operator sign-in" : "Service controls"}</h1>
        {operator.status === "loading" && <p role="status">Checking service status…</p>}
        {operator.status === "unavailable" && (
          <section className={styles.access}>
            <p role="alert">Service status is unavailable. Check the backend’s Supabase settings and migration.</p>
            <button type="button" onClick={reloadStatus}>Retry</button>
          </section>
        )}
        {operator.status === "signed_out" && (
          <form className={styles.auth} onSubmit={signIn} method="post" action="/admin/session">
            <p>Use your Klaro moderator username and password.</p>
            <label>Username<input name="username" autoComplete="username" required maxLength={32} /></label>
            <label>Password<input name="password" type="password" autoComplete="current-password" required maxLength={256} /></label>
            <button type="submit" disabled={busy}>{busy ? "Signing in…" : "Sign in"}</button>
          </form>
        )}
        {operator.status === "ready" && (
          <>
            <div className={styles.current}>
              <div>
                <p>Current mode</p>
                <strong data-mode={operator.service.mode}>{modes[operator.service.mode].label}</strong>
              </div>
              <p>Last updated <time dateTime={operator.service.updatedAt}>{new Date(operator.service.updatedAt).toLocaleString()}</time></p>
            </div>
            <form onSubmit={saveMode}>
              <fieldset className={styles.options} disabled={busy}>
                <legend>Choose service mode</legend>
                {(Object.keys(modes) as Mode[]).map((mode) => (
                  <label key={mode}>
                    <input type="radio" name="mode" value={mode} checked={selected === mode} onChange={() => setSelected(mode)} />
                    <span><strong>{modes[mode].label}</strong><span>{modes[mode].details}</span></span>
                  </label>
                ))}
              </fieldset>
              <div className={styles.actions}>
                <button type="submit" disabled={busy || selected === operator.service.mode}>
                  {busy ? "Working…" : "Apply mode"}
                </button>
                <button type="button" disabled={busy} onClick={reloadStatus}>Refresh status</button>
              </div>
            </form>
          </>
        )}
        {error && <p role="alert" className={styles.error}>{error}</p>}
        {notice && <p role="status" className={styles.notice}>{notice}</p>}
      </main>
    </div>
  );
}
