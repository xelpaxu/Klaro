"use client";

import ReportIdentifiers from "@/features/reports/report-identifiers";

import { useAuth } from "@clerk/nextjs";
import Link from "next/link";
import Skeleton from "@/components/skeleton";
import { listReports, reportStatuses, submitReport, type ReportEntry } from "@/features/reports/submit-report";
import { useEffect, useRef, useState, type FormEvent } from "react";

const field = "klaro-field mt-1 block";
const button = "klaro-primary";

export default function Reports() {
  const { isLoaded, userId } = useAuth();
  if (!isLoaded) return <div className="klaro-panel"><ReportsSkeleton /></div>;
  if (!userId) return <Link className={button} href="/sign-in?next=my-reports">Sign in to file or view reports</Link>;
  return <SignedInReports key={userId} />;
}

function SignedInReports() {
  const submission = useRef<string | null>(null);
  const focusedReference = useRef("");
  const [reports, setReports] = useState<ReportEntry[] | null>(null);
  const [next, setNext] = useState<string | null>(null);
  const [listError, setListError] = useState("");
  const [loadingMore, setLoadingMore] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [revision, refresh] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    listReports(controller.signal).then((page) => {
      setReports(page.reports);
      setNext(page.next);
      setListError("");
    }).catch((failure: unknown) => {
      if (!controller.signal.aborted) setListError(failure instanceof Error ? failure.message : "Klaro couldn’t load reports.");
    });
    return () => controller.abort();
  }, [revision]);

  useEffect(() => {
    const reference = window.location.hash.slice(1);
    if (!reference || focusedReference.current === reference || !reports?.some((item) => item.reference === reference)) return;
    focusedReference.current = reference;
    document.getElementById(reference)?.scrollIntoView({ block: "center" });
  }, [reports]);

  async function loadMore() {
    if (!next) return;
    setLoadingMore(true);
    try {
      const page = await listReports(undefined, next);
      setReports((current) => [...(current ?? []), ...page.reports]);
      setNext(page.next);
      setListError("");
    } catch (failure) {
      setListError(failure instanceof Error ? failure.message : "Klaro couldn’t load more reports.");
    } finally {
      setLoadingMore(false);
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    submission.current ??= crypto.randomUUID();
    setSaving(true);
    setMessage("Submitting for review…");
    try {
      const result = await submitReport(data, submission.current);
      submission.current = null;
      form.reset();
      setMessage(`Report saved. Reference ${result.reference}. ${reportStatuses[result.status] ?? result.status}.`);
      refresh((value) => value + 1);
    } catch (failure) {
      setMessage(failure instanceof Error ? failure.message : "Klaro couldn’t save your report.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="reports-grid">
      <form onSubmit={submit} onChange={() => { submission.current = null; }} className="klaro-panel" aria-labelledby="file-report">
        <h2 id="file-report" className="text-xl font-bold">File a report</h2>
        <fieldset disabled={saving} className="mt-4 space-y-4">
          <label className="block font-medium">Where did it happen?
            <input className={field} name="platform" required maxLength={80} placeholder="e.g. Facebook Marketplace" />
          </label>
          <label className="block font-medium">What happened?
            <textarea className={field} name="details" required maxLength={3000} rows={4} />
          </label>
          <label className="block font-medium">Payment method and provider (optional)
            <input className={field} name="paymentMethod" maxLength={100} placeholder="e.g. Maya" />
          </label>
          <label className="block font-medium">Recipient Philippine mobile number (optional)
            <input className={field} name="paymentNumber" type="tel" autoComplete="off" maxLength={64} />
          </label>
          <ReportIdentifiers />
          <label className="block font-medium">Private screenshot (optional)
            <input className={field} name="evidence" type="file" accept="image/png,image/jpeg,image/webp" />
            <span className="klaro-muted mt-1 block text-sm font-normal">PNG, JPEG, or WebP, up to 3 MB.</span>
          </label>
          <p className="klaro-muted text-sm">
            Automated triage may send your description and screenshot to Google Gemini. Redact unrelated names,
            contact details, and account information. A Klaro moderator makes the review decision.
          </p>
          <button className={button} type="submit">Submit for review</button>
        </fieldset>
        <p role="status" className="klaro-muted mt-3 break-words text-sm">{message}</p>
      </form>
      <section className="klaro-panel" aria-labelledby="submitted-reports">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 id="submitted-reports" className="text-xl font-bold">Submitted reports</h2>
          <button className="klaro-secondary" type="button" onClick={() => refresh((value) => value + 1)}>Refresh status</button>
        </div>
        {listError && <p role="status">{listError} <button className="underline" onClick={() => refresh((value) => value + 1)}>Try again</button></p>}
        {!reports && !listError && <ReportsSkeleton />}
        {reports?.length === 0 && <p>No reports submitted yet.</p>}
        <ul className="divide-y divide-[var(--line)]">
          {reports?.map((report) => (
            <li key={report.id} id={report.reference} className="scroll-mt-24 py-3 target:bg-[var(--accent-soft)]">
              <p className="break-words font-semibold">{report.platform} · {reportStatuses[report.status] ?? report.status}</p>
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
    </div>
  );
}

function ReportsSkeleton() {
  return (
    <div role="status" className="divide-y divide-[var(--line)]">
      <span className="sr-only">Loading reports</span>
      {[1, 2, 3].map((row) => (
        <div key={row} className="grid gap-2 py-3">
          <Skeleton width="min(16rem, 75%)" />
          <Skeleton width="min(10rem, 55%)" height=".75rem" />
        </div>
      ))}
    </div>
  );
}
