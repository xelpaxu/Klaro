"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import type { ReportIncident } from "@/features/chat/chat-history";
import { servicePausedMessage } from "@/lib/service-messages";
import styles from "./moderation.module.css";
import { CaseListSkeleton } from "./moderation-skeleton";

const endpoint = "/api/moderation/reports";
const statuses = {
  pending: "Pending review",
  needs_information: "Needs information",
  approved: "Approved",
  paused: "Paused",
  rejected: "Rejected",
};

type Status = keyof typeof statuses;
const statusOrder: Status[] = ["pending", "needs_information", "approved", "paused", "rejected"];
const dateFormatter = new Intl.DateTimeFormat("en-PH", { day: "numeric", month: "short", year: "numeric" });
type Report = {
  id: string;
  reference: string;
  platform: string;
  details: string | null;
  status: Status;
  version: number;
  submitted_at: string;
  masked_number: string | null;
  has_evidence: boolean;
  last_reason: string | null;
  public_summary: string | null;
  triage_state: "waiting" | "running" | "ready" | "unavailable";
  triage_model: string | null;
  findings: {
    assessment: "possible_scam" | "insufficient_evidence" | "no_clear_warning_signs";
    summary: string;
    warningSigns: string[];
    extractedText: string;
  } | null;
};

type QueuePage = { reports: Report[]; next: string | null; triageEnabled: boolean };

class QueueError extends Error {
  constructor(readonly status: number, paused: boolean) {
    super(paused ? servicePausedMessage : status === 403 ? "Switch to a Klaro admin account to review reports." :
      status === 401 ? "Sign in again to open the review queue." : "The review queue is unavailable.");
  }
}

const assessments = {
  possible_scam: "Possible scam",
  insufficient_evidence: "Insufficient evidence",
  no_clear_warning_signs: "No clear warning signs",
};

const transitions: Record<Status, readonly Status[]> = {
  pending: ["needs_information", "rejected", "approved"],
  needs_information: ["rejected", "approved"],
  approved: ["paused"],
  paused: ["needs_information", "rejected", "approved"],
  rejected: [],
};

async function loadQueue(status: Status, before?: string, signal?: AbortSignal): Promise<QueuePage> {
  const query = new URLSearchParams({ status });
  if (before) query.set("before", before);
  const response = await fetch(`${endpoint}?${query}`, { signal });
  if (!response.ok) {
    const result = await response.json().catch(() => null);
    throw new QueueError(response.status, result?.error === "service_paused");
  }
  return response.json();
}

export default function ModerationQueue() {
  const [status, setStatus] = useState<Status>("pending");
  const [page, setPage] = useState<QueuePage | null>(null);
  const [selectedId, setSelectedId] = useState<string>();
  const [error, setError] = useState("");
  const [accessError, setAccessError] = useState<number>();
  const [notice, setNotice] = useState("");
  const [revision, refresh] = useState(0);
  const [paging, setPaging] = useState(false);
  const [loading, setLoading] = useState(true);
  const lastOpened = useRef<string>(undefined);

  useEffect(() => {
    const controller = new AbortController();
    loadQueue(status, undefined, controller.signal).then((result) => {
      if (controller.signal.aborted) return;
      setPage(result);
      setError("");
      setLoading(false);
    }).catch((failure: unknown) => {
      if (controller.signal.aborted) return;
      setPage(null);
      setAccessError(failure instanceof QueueError ? failure.status : undefined);
      setError(failure instanceof QueueError ? failure.message : "The review queue is unavailable.");
      setLoading(false);
    });
    return () => controller.abort();
  }, [status, revision]);

  async function loadMore() {
    if (!page?.next) return;
    setPaging(true);
    try {
      const result = await loadQueue(status, page.next);
      setPage({ ...result, reports: [...page.reports, ...result.reports] });
      setError("");
    } catch (failure) {
      if (failure instanceof QueueError && (failure.status === 401 || failure.status === 403)) {
        setPage(null);
        setAccessError(failure.status);
      }
      setError(failure instanceof Error ? failure.message : "More reports could not be loaded.");
    } finally {
      setPaging(false);
    }
  }

  const active = page?.reports.find(({ id }) => id === selectedId);
  const index = active && page ? page.reports.indexOf(active) : -1;

  useEffect(() => {
    function restoreCase(event: PopStateEvent) {
      setSelectedId(event.state?.moderationCase);
    }
    window.addEventListener("popstate", restoreCase);
    return () => window.removeEventListener("popstate", restoreCase);
  }, []);

  useEffect(() => {
    if (selectedId) {
      lastOpened.current = selectedId;
      document.getElementById("case-review")?.focus();
    } else if (lastOpened.current) {
      const target = document.getElementById(`open-${lastOpened.current}`) ?? document.getElementById("queue-title");
      target?.focus();
      lastOpened.current = undefined;
    }
  }, [selectedId]);

  function changeStatus(value: Status) {
    if (status === value) return;
    setPage(null);
    setError("");
    setNotice("");
    setSelectedId(undefined);
    setLoading(true);
    setStatus(value);
  }

  function refreshQueue() {
    setError("");
    setLoading(true);
    refresh((version) => version + 1);
  }

  function selectReport(id: string) {
    const state = { ...window.history.state, moderationCase: id };
    if (active) window.history.replaceState(state, "");
    else window.history.pushState(state, "");
    setNotice("");
    setSelectedId(id);
  }

  function returnToQueue() {
    if (window.history.state?.moderationCase) window.history.back();
    else setSelectedId(undefined);
  }

  if (accessError === 401 || accessError === 403) {
    return (
      <section className={`${styles.access} ${styles.signIn}`}>
        <h1>Moderator sign-in required</h1>
        <p role="alert">{error}</p>
        <Link href="/moderation/sign-in">Sign in to moderation</Link>
      </section>
    );
  }

  return (
    <div className={active ? `${styles.board} ${styles.caseBoard}` : styles.board}>
      {error && <p role="alert" className={styles.notice}>{error}</p>}
      {notice && <p role="status" className={styles.notice}>{notice}</p>}
      {active && page ? (
        <>
          <nav className={styles.casePager} aria-label="Case navigation">
            <button type="button" onClick={returnToQueue}>← Back to queue</button>
            <div>
              <button type="button" disabled={index < 1} onClick={() => selectReport(page.reports[index - 1].id)}>Previous</button>
              <span className={styles.position} aria-label={`Report ${index + 1} of ${page.reports.length} loaded`}>
                {index + 1} / {page.reports.length}
              </span>
              <button type="button" disabled={index >= page.reports.length - 1}
                onClick={() => selectReport(page.reports[index + 1].id)}>Next</button>
            </div>
          </nav>
          <ReportReview key={`${active.id}:${active.version}`} report={active} triageEnabled={page.triageEnabled}
            paging={paging || loading} onSaved={(message, moved) => {
              setNotice(message);
              if (moved) returnToQueue();
              refreshQueue();
            }} />
        </>
      ) : (
        <div className={styles.queueLayout}>
          <nav className={styles.queueNav} aria-label="Report status">
            <p>Report queues</p>
            {statusOrder.map((value) => (
              <button type="button" key={value} aria-current={status === value ? "true" : undefined}
                disabled={paging} onClick={() => changeStatus(value)}>{statuses[value]}</button>
            ))}
          </nav>
          <div className={styles.queueContent}>
          <header className={styles.heading}>
            <div>
              <h1 id="queue-title" tabIndex={-1}>{statuses[status]}</h1>
              {page && <p className={styles.queueCount}>
                {page.reports.length} {page.reports.length === 1 ? "report" : "reports"}{page.next ? " loaded" : ""}
              </p>}
            </div>
            <button className="klaro-secondary" type="button" disabled={paging || loading} onClick={refreshQueue}>
              {loading && page ? "Refreshing…" : "Refresh"}
            </button>
          </header>
          {!page && loading && <CaseListSkeleton />}
          {page && (page.reports.length ? (
            <>
              <div className={styles.ledgerShell}>
              <table className={styles.ledger}>
                <caption className="sr-only">{statuses[status]} reports</caption>
                <thead>
                  <tr><th scope="col">Platform / reference</th><th scope="col">Submitted</th>
                    <th scope="col" className={styles.evidenceColumn}>Evidence</th><th scope="col"><span className="sr-only">Action</span></th></tr>
                </thead>
                <tbody>
                  {page.reports.map((report) => (
                    <tr key={report.id}>
                      <th scope="row">
                        <span className={styles.reportTitle}>{report.platform}</span>
                        <span className={styles.rowRef}>{report.reference}</span>
                        <span className={styles.mobileEvidence}>{report.has_evidence ? "Screenshot" : "Text only"}</span>
                      </th>
                      <td><time dateTime={report.submitted_at}>{dateFormatter.format(new Date(report.submitted_at))}</time></td>
                      <td className={styles.evidenceColumn}>{report.has_evidence ? "Screenshot" : "Text only"}</td>
                      <td><button id={`open-${report.id}`} type="button" className={styles.openReport}
                        onClick={() => selectReport(report.id)}>
                        Open<span className="sr-only"> {report.platform} report {report.reference}</span>
                      </button></td>
                    </tr>
                  ))}
                </tbody>
              </table>
              </div>
              {page.next && (
                <button className={`klaro-secondary ${styles.loadMore}`} type="button" onClick={loadMore} disabled={paging || loading}>
                  {paging ? "Loading…" : "Load more reports"}
                </button>
              )}
            </>
          ) : <div className={styles.empty}><h2>No reports in this queue</h2></div>)}
          </div>
        </div>
      )}
    </div>
  );
}


type CaseContext = {
  conversationExcerpt: string;
  recipient: string | null;
  recipientUnavailable: boolean;
  incident: ReportIncident;
  patterns?: string[];
  identifiers?: string[];
};

function CaseMaterial({ title, hint, children }: { title: string; hint: string; children: ReactNode }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [opened, setOpened] = useState(false);

  return (
    <>
      <button type="button" className={styles.materialButton} aria-haspopup="dialog" onClick={() => {
        setOpened(true);
        dialog.current?.showModal();
      }}>
        <span><strong>{title}</strong><small>{hint}</small></span>
        <span aria-hidden="true">↗</span>
      </button>
      <dialog ref={dialog} aria-label={title} className={styles.materialDialog} onClose={() => setOpened(false)}>
        <header>
          <h3>{title}</h3>
          <button type="button" className="klaro-secondary" onClick={() => dialog.current?.close()}>Close</button>
        </header>
        {opened && <div className={styles.materialContent}>{children}</div>}
      </dialog>
    </>
  );
}

function PrivateCaseContext({ report, children }: { report: Report; children: ReactNode }) {
  const { id, masked_number: maskedNumber } = report;
  const [context, setContext] = useState<CaseContext>();
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    fetch(`${endpoint}?caseContext=${id}`, { signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) throw new Error("Case context unavailable");
        const result: CaseContext = await response.json();
        if (!controller.signal.aborted) setContext(result);
      })
      .catch(() => {
        if (!controller.signal.aborted) setFailed(true);
      });
    return () => controller.abort();
  }, [id, attempt]);

  const incident = context?.incident;
  const facts = [
    ["Suspected scam or event", incident?.incidentType],
    ["Platform", report.platform],
    ["Payment method", incident?.paymentMethod],
    ["Payment status", incident?.paymentStatus],
    ["Amount", incident?.amount],
    ["Outcome or harm", incident?.impact],
  ];

  return (
    <>
      <section className={styles.caseOverview}>
        <h3>Conversation summary</h3>
        <p className={`${styles.reportText} ${styles.summaryPreview}`}>
          {incident?.conversationSummary || report.details || "No description provided."}
        </p>
        <dl className={styles.caseFacts}>
          {facts.map(([label, value]) => (
            <div key={label}><dt>{label}</dt><dd>{value || (context ? "Not provided" : "—")}</dd></div>
          ))}
        </dl>
        {!!context?.patterns?.length && <p className={styles.meta}>Detected tactics for review · {context.patterns.join(", ")}</p>}
      </section>
      {failed && (
        <p role="status">Private case details couldn’t load.{" "}
          <button type="button" className="klaro-secondary" onClick={() => {
            setFailed(false);
            setAttempt((count) => count + 1);
          }}>Retry</button>
        </p>
      )}
      <div className={styles.caseMaterials}>
        <CaseMaterial title="Submitted report" hint="Full account and recipient">
          {!!context?.identifiers?.length && (
            <section><h4>Reported identifiers</h4><ul>{context.identifiers.map((value) => <li key={value}>{value}</li>)}</ul></section>
          )}
          {incident?.conversationSummary && (
            <section><h4>Conversation summary</h4><p className={styles.reportText}>{incident.conversationSummary}</p></section>
          )}
          <section><h4>Incident description</h4><p className={styles.reportText}>{report.details || "No description provided."}</p></section>
          {context?.recipient ? (
            <details>
              <summary>View submitted recipient number ({maskedNumber ?? "private"})</summary>
              <p><code>{context.recipient}</code></p>
            </details>
          ) : maskedNumber && (
            <p>Recipient number {maskedNumber}. {context?.recipientUnavailable && "The full number couldn’t be opened."}</p>
          )}
        </CaseMaterial>
        <CaseMaterial title="Reporter’s messages" hint="Submitted chat excerpt">
          {failed ? <p>Private case details couldn’t load.</p> :
            !context ? <p role="status">Loading private case details…</p> :
              <p className={styles.reportText}>{context.conversationExcerpt || "No conversation excerpt was submitted with this report."}</p>}
        </CaseMaterial>
        {children}
      </div>
    </>
  );
}

function ReportReview({ report, triageEnabled, paging, onSaved }: {
  report: Report;
  triageEnabled: boolean;
  paging: boolean;
  onSaved: (message: string, moved: boolean) => void;
}) {
  const choices = transitions[report.status];
  const [decision, setDecision] = useState<Status | "">("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [evidenceError, setEvidenceError] = useState(false);

  async function update(payload: { action: "review" | "triage" } & Record<string, unknown>, success: string) {
    setBusy(true);
    setMessage("");
    try {
      const response = await fetch(endpoint, {
        method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload),
      });
      if (!response.ok) {
        const result = await response.json();
        setMessage(result.error === "service_paused" ? servicePausedMessage :
          result.error === "triage_unavailable" ? "AI triage is unavailable. You can still review the report manually." :
          result.error === "review_conflict" ? "This report changed. Refresh the queue and review it again." :
          result.error === "invalid_public_summary" ? "Use a short public summary without numbers, email addresses, or links." :
            "Klaro couldn’t save the change. Try again.");
        return;
      }
      onSaved(success, payload.action === "review");
    } catch {
      setMessage("Klaro couldn’t confirm the change. Refresh before retrying.");
    } finally {
      setBusy(false);
    }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!decision) return;
    const fields = new FormData(event.currentTarget);
    void update({
      action: "review", id: report.id, version: report.version, decision,
      reason: fields.get("reason"), summary: decision === "approved" ? fields.get("summary") : undefined,
    }, `${report.reference} marked ${statuses[decision].toLowerCase()}.`);
  }

  return (
    <article id="case-review" tabIndex={-1} className={styles.review}>
      <header className={styles.caseHeader}>
        <p className={styles.reference}>{report.reference}</p>
        <h2>{report.platform}</h2>
        <div className={styles.caseMeta}>
          <span className={styles.caseStatus} data-status={report.status}>{statuses[report.status]}</span>
          <span>{report.masked_number ?? "No payment number"}</span>
          <time dateTime={report.submitted_at}>{dateFormatter.format(new Date(report.submitted_at))}</time>
        </div>
      </header>

      <div className={styles.caseBody}>
        <PrivateCaseContext report={report}>
          {report.has_evidence && (
            <CaseMaterial title="Private screenshot" hint="Submitted evidence">
              {evidenceError ? <p role="alert">The screenshot could not be loaded.{" "}
                <button type="button" className="klaro-secondary" onClick={() => setEvidenceError(false)}>Retry</button>
              </p> : <Image unoptimized src={`${endpoint}?evidence=${report.id}`} alt="Screenshot submitted as report evidence"
                width={1000} height={700} className={styles.evidence} onError={() => setEvidenceError(true)} />}
            </CaseMaterial>
          )}
          {(report.findings || triageEnabled) && (
            <CaseMaterial title="AI evidence notes" hint="Warning signs and screenshot text">
              <div className={styles.triage}>
                {report.findings ? (
                  <>
                    <p><strong>{assessments[report.findings.assessment]}</strong></p>
                    <p>{report.findings.summary}</p>
                    {report.findings.warningSigns.length > 0 && (
                      <ul>{report.findings.warningSigns.map((sign, index) => <li key={index}>{sign}</li>)}</ul>
                    )}
                    {report.findings.extractedText && (
                      <details>
                        <summary>Extracted screenshot text</summary>
                        <p className={styles.reportText}>{report.findings.extractedText}</p>
                      </details>
                    )}
                    <p className={styles.meta}>{report.triage_model}</p>
                  </>
                ) : (
                  <>
                    <p>{!triageEnabled ? "AI evidence scanning is disabled." :
                      report.triage_state === "running" ? "The scan is running. Refresh for the result." :
                      "No AI evidence notes are available."}</p>
                    {triageEnabled && (report.status === "pending" || report.status === "needs_information")
                      && report.triage_state !== "running" && (
                      <button type="button" disabled={busy || paging} className="klaro-secondary"
                        onClick={() => update({ action: "triage", reference: report.reference }, "Evidence scan requested. Refresh for the result.")}>
                        Scan evidence
                      </button>
                    )}
                  </>
                )}
              </div>
            </CaseMaterial>
          )}
          {(report.last_reason || report.public_summary) && (
            <CaseMaterial title="Previous decision" hint="Review notes and public summary">
              {report.last_reason && <section><h4>Last decision reason</h4><p className={styles.reportText}>{report.last_reason}</p></section>}
              {report.public_summary && <section><h4>Public summary</h4><p className={styles.reportText}>{report.public_summary}</p></section>}
            </CaseMaterial>
          )}
        </PrivateCaseContext>
      </div>

      {choices.length > 0 && (
        <form onSubmit={submit} className={styles.decision}>
          <h3>Moderator decision</h3>
          <fieldset disabled={busy || paging}>
            <div className={styles.decisionField}>
              <label htmlFor="moderation-decision">Decision</label>
              <select id="moderation-decision" className="klaro-field" value={decision} required
                onChange={(event) => setDecision(event.target.value as Status)}>
                <option value="" disabled>Choose an outcome</option>
                {choices.map((choice) => <option key={choice} value={choice}>{statuses[choice]}</option>)}
              </select>
            </div>
            {decision === "approved" && (
              <label>Public summary
                <textarea className="klaro-field" name="summary" required maxLength={500} rows={3}
                  placeholder="Describe the reviewed incident without identifying anyone." />
              </label>
            )}
            <label>Private reason
              <textarea className="klaro-field" name="reason" required maxLength={1000} rows={2} />
            </label>
            <button className="klaro-primary" type="submit">{busy ? "Saving…" : "Record decision"}</button>
          </fieldset>
          {message && <p role="alert">{message}</p>}
        </form>
      )}
    </article>
  );
}
