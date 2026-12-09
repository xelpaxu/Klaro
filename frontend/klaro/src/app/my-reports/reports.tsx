"use client";

import { UserButton, useAuth } from "@clerk/nextjs";
import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent } from "react";

type Report = { id: string; reference: string; platform: string; status: string; submitted_at: string };
const statuses: Record<string, string> = {
  pending: "Pending review", approved: "Approved", rejected: "Rejected",
  paused: "Paused", needs_information: "More information needed",
};
const field = "klaro-field mt-1 block";
const button = "klaro-primary";

async function listReports(signal?: AbortSignal, before?: string) {
  const response = await fetch(before ? `/api/reports?before=${encodeURIComponent(before)}` : "/api/reports", { signal });
  if (!response.ok) throw new Error("Reports unavailable");
  return response.json() as Promise<{ reports: Report[]; next: string | null }>;
}

export default function Reports() {
  const { isLoaded, userId } = useAuth();
  if (!isLoaded) return <p role="status">Checking sign-in…</p>;
  if (!userId) return <Link className={button} href="/sign-in">Sign in to file or view reports</Link>;
  return <SignedInReports key={userId} />;
}

function SignedInReports() {
  const submission = useRef<string | null>(null);
  const [reports, setReports] = useState<Report[] | null>(null);
  const [next, setNext] = useState<string | null>(null);
  const [listError, setListError] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [revision, refresh] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    listReports(controller.signal).then((page) => {
      setReports(page.reports);
      setNext(page.next);
      setListError(false);
    }).catch(() => {
      if (!controller.signal.aborted) setListError(true);
    });
    return () => controller.abort();
  }, [revision]);

  async function loadMore() {
    if (!next) return;
    setLoadingMore(true);
    try {
      const page = await listReports(undefined, next);
      setReports((current) => [...(current ?? []), ...page.reports]);
      setNext(page.next);
      setListError(false);
    } catch {
      setListError(true);
    } finally {
      setLoadingMore(false);
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const evidence = data.get("evidence");
    if (evidence instanceof File && evidence.size > 3 * 1024 * 1024) {
      setMessage("Choose a screenshot under 3 MB.");
      return;
    }
    submission.current ??= crypto.randomUUID();
    data.set("submission", submission.current);
    setSaving(true);
    setMessage("Submitting for review…");
    try {
      const response = await fetch("/api/reports", { method: "POST", body: data });
      const result = await response.json();
      if (!response.ok) {
        const errors: Record<string, string> = {
          invalid_evidence: "Choose a PNG, JPEG, or WebP screenshot under 3 MB.",
          invalid_request: "Check the report fields and enter a valid Philippine mobile number if you have one.",
          unauthorized: "Your session ended. Sign in again before submitting.",
          submission_conflict: "This submission ID is already in use. Refresh My Reports before filing again.",
        };
        setMessage(errors[result.error] ?? "Klaro couldn’t save the report. Try again.");
        return;
      }
      submission.current = null;
      form.reset();
      setMessage(`Report saved. Reference ${result.reference}. ${statuses[result.status] ?? result.status}.`);
      refresh((value) => value + 1);
    } catch {
      setMessage("Klaro couldn’t confirm the save. Retry to check the same submission.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <div className="mb-5"><UserButton /></div>
      <form onSubmit={submit} onChange={() => { submission.current = null; }} className="klaro-panel">
        <h2 className="text-xl font-bold">File a report</h2>
        <fieldset disabled={saving} className="mt-4 space-y-4">
          <label className="block font-medium">Where did it happen?
            <input className={field} name="platform" required maxLength={80} placeholder="e.g. Facebook Marketplace" />
          </label>
          <label className="block font-medium">What happened?
            <textarea className={field} name="details" required maxLength={3000} rows={4} />
          </label>
          <label className="block font-medium">Recipient GCash number (optional)
            <input className={field} name="paymentNumber" type="tel" autoComplete="off" maxLength={64} />
          </label>
          <label className="block font-medium">Private screenshot (optional)
            <input className={field} name="evidence" type="file" accept="image/png,image/jpeg,image/webp" />
            <span className="klaro-muted mt-1 block text-sm font-normal">PNG, JPEG, or WebP, up to 3 MB.</span>
          </label>
          <button className={button} type="submit">Submit for review</button>
        </fieldset>
        <p role="status" className="klaro-muted mt-3 break-words text-sm">{message}</p>
      </form>
      <section className="klaro-panel mt-6" aria-label="Submitted reports">
        <h2 className="mb-3 text-xl font-bold">Submitted reports</h2>
        {listError && <p role="status">Klaro couldn’t load reports. <button className="underline" onClick={() => refresh((value) => value + 1)}>Try again</button></p>}
        {!reports && !listError && <p role="status">Loading reports…</p>}
        {reports?.length === 0 && <p>No reports submitted yet.</p>}
        <ul className="divide-y divide-[var(--line)]">
          {reports?.map((report) => (
            <li key={report.id} className="py-3">
              <p className="break-words font-semibold">{report.platform} · {statuses[report.status] ?? report.status}</p>
              <p className="klaro-muted break-all text-sm">{report.reference}</p>
              <time className="klaro-muted text-sm" dateTime={report.submitted_at}>
                {new Date(report.submitted_at).toLocaleDateString()}
              </time>
            </li>
          ))}
        </ul>
        {next && <button type="button" disabled={loadingMore} className={button} onClick={loadMore}>
          {loadingMore ? "Loading…" : "Load more reports"}
        </button>}
      </section>
    </>
  );
}
