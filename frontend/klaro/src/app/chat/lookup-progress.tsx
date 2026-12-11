import Image from "next/image";
import { useSyncExternalStore } from "react";
import { FileCheck2, FileText, MessageSquare, ScanSearch, ShieldCheck } from "@/components/icons";
import type { LookupStep, ReportDraftStep } from "@/features/chat/chat-history";
import styles from "./chat.module.css";

const details = {
  lookup: {
    title: "Check reviewed reports",
    active: "Searching Klaro’s reviewed reports",
    done: "Report lookup finished",
    icon: ScanSearch,
    source: "Klaro",
  },
  review: {
    title: "Review what happened",
    active: "Considering the details you shared",
    done: "Context review finished",
    icon: MessageSquare,
    source: "Kwago",
  },
  save: {
    title: "Prepare your reply",
    active: "Saving your result and reply to this chat",
    done: "Reply ready",
    icon: FileCheck2,
    source: "Klaro",
  },
  report_read: {
    title: "Read this conversation", active: "Loading the details you shared", done: "Conversation loaded",
    icon: MessageSquare, source: "Klaro",
  },
  report_extract: {
    title: "Draft the incident summary", active: "Organizing your account of what happened", done: "Drafting step finished",
    icon: ScanSearch, source: "Kwago",
  },
  report_review: {
    title: "Review your details", active: "Preparing the editable fields", done: "Ready for your edits",
    icon: FileText, source: "You",
  },
  report_submit: {
    title: "Submit for moderator review", active: "Saving your confirmed report", done: "Report saved",
    icon: FileCheck2, source: "Klaro",
  },
  report_queued: {
    title: "Await moderator review", active: "Moving your report into review", done: "In the moderator queue",
    icon: ShieldCheck, source: "Moderator",
  },
  report_decision: {
    title: "Moderator status updated", active: "Checking the review status", done: "Review status updated",
    icon: FileCheck2, source: "Moderator",
  },
};

export type ProgressStep = LookupStep | ReportDraftStep | "report_submit" | "report_queued" | "report_decision";

type Activity = { steps: readonly ProgressStep[]; complete: boolean };
const activityEvent = "klaro-chat-activity";

function subscribeToActivity(listener: () => void) {
  window.addEventListener(activityEvent, listener);
  window.addEventListener("storage", listener);
  return () => {
    window.removeEventListener(activityEvent, listener);
    window.removeEventListener("storage", listener);
  };
}

function readActivity(key: string) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

export function saveActivity(key: string, steps: readonly ProgressStep[], complete: boolean) {
  if (!steps.length) return;
  try {
    localStorage.setItem(key, JSON.stringify({ steps, complete }));
    window.dispatchEvent(new Event(activityEvent));
  } catch {
    // Live progress is still available when local storage is disabled or full.
  }
}

export function SavedActivity({ activityKey, report = false }: { activityKey: string; report?: boolean }) {
  const raw = useSyncExternalStore(subscribeToActivity, () => readActivity(activityKey), () => null);
  let activity: Activity | null;
  try {
    activity = raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
  const steps = Array.isArray(activity?.steps)
    ? activity.steps.filter((step): step is ProgressStep => typeof step === "string" && Object.hasOwn(details, step))
    : [];
  if (!steps.length) return null;
  return (
    <details className={styles.savedActivity}>
      <summary>{report ? "Report activity" : "Kwago activity"}</summary>
      <ol>
        {steps.map((step, index) => (
          <li key={step}>{!activity?.complete && index === steps.length - 1 ? details[step].title : details[step].done}</li>
        ))}
      </ol>
      {!activity?.complete && <p>Last recorded step shown.</p>}
    </details>
  );
}

export default function LookupProgress({ steps, report = false, complete = false }: {
  steps: readonly ProgressStep[];
  report?: boolean;
  complete?: boolean;
}) {
  const activeStep = steps.at(-1);
  if (!activeStep) return null;
  const upcoming = report || steps.includes("save") ? steps : [...steps, "save" as const];

  return (
    <section className={styles.progress} aria-label={report ? "Report activity" : "Kwago activity"}>
      <Image className={styles.progressBrand} src="/owl.gif" width={361} height={271} alt="" unoptimized />
      <div className={styles.progressBody}>
        <p className={styles.progressTitle}>{report ? "Klaro report activity" : "Working on your reply"}</p>
        <p className="sr-only" role="status">{complete ? details[activeStep].done : details[activeStep].active}</p>
        <ol aria-live="off">
          {upcoming.map((step) => {
            const { title, icon: Icon, source, active, done } = details[step];
            const state = step === activeStep && !complete ? "active" : steps.includes(step) ? "done" : "pending";
            return (
              <li key={step} data-state={state}>
                <span className={styles.stepMarker} aria-hidden="true"><Icon width={16} height={16} /></span>
                <div className={styles.stepCopy}>
                  <strong>{title}</strong>
                  <span>{state === "active" ? active : state === "done" ? done : "Up next"}</span>
                </div>
                <span className={styles.stepSource}>{source}</span>
                {state === "done" && <span className={styles.stepDone} aria-label="Complete">✓</span>}
              </li>
            );
          })}
        </ol>
      </div>
    </section>
  );
}
