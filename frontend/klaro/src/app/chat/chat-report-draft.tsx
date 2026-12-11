"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { prepareReportDraft, type ReportDraft } from "@/features/chat/chat-history";
import { listReports, reportStatuses, submitReport } from "@/features/reports/submit-report";
import LookupProgress, { type ProgressStep } from "./lookup-progress";
import styles from "./chat.module.css";
import ReportIdentifiers from "@/features/reports/report-identifiers";

export default function ChatReportDraft({ threadId, replyId, images, recipientNumber }: {
  threadId: string;
  replyId: string;
  images: readonly File[];
  recipientNumber?: string;
}) {
  const [steps, setSteps] = useState<ProgressStep[]>([]);
  const [draft, setDraft] = useState<ReportDraft>();
  const [attempt, retry] = useState(0);
  const [status, setStatus] = useState<"drafting" | "editing" | "submitting" | "submitted" | "error">("drafting");
  const [error, setError] = useState("");
  const [receipt, setReceipt] = useState<{ reference: string; status: string }>();
  const ids = useRef<string | null>(null);
  const panel = useRef<HTMLElement>(null);

  useEffect(() => {
    const controller = new AbortController();
    prepareReportDraft(threadId, replyId, images, (step) => {
      if (!controller.signal.aborted) setSteps((previous) => [...previous, step]);
    }, controller.signal).then((result) => {
      if (controller.signal.aborted) return;
      setDraft(result);
      setStatus("editing");
    }).catch((failure: Error) => {
      if (controller.signal.aborted) return;
      setError(failure.message);
      setStatus("error");
    });
    return () => controller.abort();
  }, [threadId, replyId, images, attempt]);

  useEffect(() => {
    panel.current?.scrollIntoView({ block: "nearest" });
  }, [status]);

  useEffect(() => {
    if (!receipt || receipt.status !== "pending") return;
    const controller = new AbortController();
    let checking = false;
    const timer = window.setInterval(async () => {
      if (checking || document.visibilityState !== "visible") return;
      checking = true;
      try {
        const result = await listReports(controller.signal);
        const updated = result.reports.find(({ reference }) => reference === receipt.reference);
        if (!controller.signal.aborted && updated && updated.status !== "pending") {
          setReceipt({ reference: updated.reference, status: updated.status });
          setSteps((previous) => [...previous, "report_decision"]);
        }
      } catch {
        // Keep displaying the most recently confirmed status until the next check.
      } finally {
        checking = false;
      }
    }, 15000);
    return () => {
      window.clearInterval(timer);
      controller.abort();
    };
  }, [receipt]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (status !== "editing") return;
    const data = new FormData(event.currentTarget);
    const selected = data.get("chatEvidence");
    data.delete("chatEvidence");
    const upload = data.get("evidence");
    if (typeof selected === "string" && /^\d+$/.test(selected) && (!(upload instanceof File) || !upload.size)) {
      const screenshot = images[Number(selected)];
      if (screenshot) data.set("evidence", screenshot);
    }
    ids.current ??= crypto.randomUUID();
    setError("");
    setStatus("submitting");
    setSteps((previous) => [...previous, "report_submit"]);
    try {
      const [result] = await Promise.all([
        submitReport(data, ids.current),
        new Promise<void>((resolve) => setTimeout(resolve, 450)),
      ]);
      if (result.status === "pending") setSteps((previous) => [...previous, "report_queued"]);
      setReceipt(result);
      setStatus("submitted");
    } catch (failure) {
      setSteps((previous) => previous.filter((step) => step !== "report_submit"));
      setError(failure instanceof Error ? failure.message : "The report could not be saved.");
      setStatus("editing");
    }
  }

  return (
    <section className={styles.reportInline} ref={panel} aria-label="Klaro report draft">
      {steps.length > 0 && (
        <LookupProgress steps={steps} report complete={status === "editing" || status === "submitted"} />
      )}
      {error && <p role="alert">{error}</p>}
      {status === "drafting" && steps.length === 0 && <p role="status">Starting your report draft…</p>}
      {status === "error" && (
        <button type="button" className="klaro-secondary" onClick={() => {
          setError("");
          setSteps([]);
          setStatus("drafting");
          retry((value) => value + 1);
        }}>Retry draft</button>
      )}

      {receipt ? (
        <div className={styles.reportReceipt} role="status">
          <strong>{reportStatuses[receipt.status] ?? receipt.status}</strong>
          <p>Reference <code>{receipt.reference}</code></p>
          {receipt.status === "pending" && (
            <p>Your report is in the review queue. A moderator must approve it before it can appear in Klaro’s payment checks.</p>
          )}
          <Link className="klaro-secondary" href={`/my-reports#${receipt.reference}`}>Track in My Reports</Link>
        </div>
      ) : draft && !draft.ready ? (
        <div className={styles.reportQuestions}>
          <p>Tell Kwago a little more before filing this report.</p>
          <ul>{draft.questions.map((question) => <li key={question}>{question}</li>)}</ul>
          <button type="button" className="klaro-secondary" onClick={() => setDraft({ ...draft, ready: true })}>
            Fill in the missing details
          </button>
        </div>
      ) : draft?.ready && (
        <form onSubmit={submit} onChange={() => { ids.current = null; }}>
          {draft.questions.length > 0 && (
            <div className={styles.reportQuestions}>
              <strong>Details to confirm</strong>
              <ul>{draft.questions.map((question, index) => <li key={index}>{question}</li>)}</ul>
            </div>
          )}
          <fieldset className={styles.reportFields} disabled={status === "submitting"}>
            <label>Where did it happen?
              <input className="klaro-field" name="platform" defaultValue={draft.platform} maxLength={80}
                placeholder="e.g. Facebook Marketplace" required />
            </label>
            <label>What happened?
              <textarea className="klaro-field" name="details" defaultValue={draft.details} rows={4} maxLength={3000}
                placeholder="Describe what they asked for, what you did, and what happened afterward." required />
            </label>
            <label>Conversation summary <span>(optional)</span>
              <textarea className="klaro-field" name="conversationSummary" rows={3} maxLength={800}
                defaultValue={draft.conversationSummary} />
            </label>
            {([
              ["incidentType", "Suspected scam or event", 100],
              ["paymentMethod", "Payment method and provider", 100],
              ["paymentStatus", "Payment status", 100],
              ["amount", "Amount and currency", 100],
              ["impact", "Outcome or harm", 250],
            ] as const).map(([name, label, maxLength]) => (
              <label key={name}>{label} <span>(optional)</span>
                <input className="klaro-field" name={name} defaultValue={draft[name]} maxLength={maxLength} />
              </label>
            ))}
            <label>Recipient GCash number <span>(optional)</span>
              <input className="klaro-field" name="paymentNumber" type="tel" autoComplete="off" maxLength={64}
                defaultValue={recipientNumber} />
              <span>Confirm or clear this number before sharing it with moderators. Numbers in saved chats are masked.</span>
            </label>
            <ReportIdentifiers />
            <label>Your messages for the moderator <span>(optional)</span>
              <textarea className="klaro-field" name="conversationExcerpt" defaultValue={draft.conversationExcerpt}
                rows={5} maxLength={6000} />
              <span>Review, edit, or clear this excerpt before submitting.</span>
            </label>
            {images.length > 0 && (
              <label>Include a screenshot from this chat <span>(optional)</span>
                <select className="klaro-field" name="chatEvidence" defaultValue="">
                  <option value="">None</option>
                  {images.map((image, index) => <option key={index} value={index}>Screenshot {index + 1} · {image.name}</option>)}
                </select>
              </label>
            )}
            <label>{images.length ? "Upload a different private screenshot" : "Private screenshot"} <span>(optional)</span>
              <input className="klaro-field" name="evidence" type="file" accept="image/png,image/jpeg,image/webp" />
            </label>
            <p className={styles.note}>Check these details before submitting. Automated triage may send the description
              and screenshot to Google Gemini. Redact unrelated personal details and never share PINs, passwords, or codes.</p>
            <button className="klaro-primary" type="submit">{status === "submitting" ? "Submitting…" : "Submit for review"}</button>
          </fieldset>
        </form>
      )}
    </section>
  );
}
