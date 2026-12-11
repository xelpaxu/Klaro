import { servicePausedMessage } from "@/lib/service-messages";

export type CheckResult =
  | { status: "reviewed_report_match"; maskedPaymentNumber: string; reportCount?: number; report: { sourcePlatform: string; summary: string } }
  | { status: "no_reviewed_match"; maskedPaymentNumber: string }
  | { status: "identifier_match"; label: string; value: string; report: ReviewedScam }
  | { status: "identifier_no_match"; label: string; value: string }
  | { status: "pattern_similarity"; report: ReviewedScam }
  | { status: "invalid_request" | "rate_limited" | "check_unavailable" };

type ReviewedScam = { sourcePlatform: string; summary: string; patterns: string[] };

export type Message = {
  id: string;
  role: "user" | "assistant";
  body: string;
  payment_check: CheckResult | null;
  created_at: string;
};

type Cursor = { id: string; time: string };

export type HistoryPage = {
  conversations: { id: string; title: string; updated_at: string }[];
  next: Cursor | null;
};

export type ThreadPage = { messages: Message[]; next: string | null };

export class ChatHistorySessionError extends Error {}

const endpoint = "/api/chat/history";
const lookupStepDuration = { lookup: 550, review: 400, save: 200 };
export type LookupStep = keyof typeof lookupStepDuration;
const reportStepDuration = { report_read: 400, report_extract: 500, report_review: 200 };
export type ReportDraftStep = keyof typeof reportStepDuration;
export type ReportIncident = {
  conversationSummary?: string;
  incidentType?: string;
  paymentMethod?: string;
  paymentStatus?: string;
  amount?: string;
  impact?: string;
};

export type ReportDraft = ReportIncident & {
  platform: string;
  details: string;
  questions: string[];
  conversationExcerpt?: string;
  ready: boolean;
};

async function historyRequest<T>(query: URLSearchParams, options?: RequestInit): Promise<T> {
  const response = await fetch(`${endpoint}?${query}`, options);
  if (!response.ok) {
    const result = await response.json().catch(() => null);
    if (result?.error === "service_paused") throw new Error(servicePausedMessage);
    if (result?.error === "auth_unavailable") {
      throw new Error("The server couldn’t reach Clerk to verify your session. Try again.");
    }
    if (response.status === 401) throw new ChatHistorySessionError("Chat history is unavailable right now.");
    throw new Error(response.status === 409 ? "This chat could not be updated. Refresh and retry." :
      "Chat history is unavailable. Try again.");
  }
  return response.json();
}

export function listChats(q: string, before?: Cursor, signal?: AbortSignal) {
  const query = new URLSearchParams({ q });
  if (before) {
    query.set("before", before.id);
    query.set("beforeTime", before.time);
  }
  return historyRequest<HistoryPage>(query, { signal });
}

export function listMessages(thread: string, before?: string, signal?: AbortSignal) {
  const query = new URLSearchParams({ thread });
  if (before) query.set("before", before);
  return historyRequest<ThreadPage>(query, { signal });
}

export function saveChat(payload: object, signal?: AbortSignal) {
  return historyRequest<{ saved: true }>(new URLSearchParams(), {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload), signal,
  });
}

async function* chatEvents(path: string, payload: Record<string, string>, images: readonly File[], signal?: AbortSignal) {
  let body: FormData | string = JSON.stringify(payload);
  if (images.length) {
    const form = new FormData();
    for (const [key, value] of Object.entries(payload)) form.set(key, value);
    for (const image of images) form.append("images", image);
    body = form;
  }
  const response = await fetch(path, {
    method: "POST", headers: typeof body === "string" ? { "Content-Type": "application/json" } : undefined, body, signal,
  });
  if (!response.ok || !response.body) {
    const failure = await response.json().catch(() => null);
    if (failure?.error === "service_paused") throw new Error(servicePausedMessage);
    if (failure?.error === "invalid_images") throw new Error("Use up to three PNG, JPEG, or WebP screenshots totaling 3 MB.");
    if (path === "/api/chat/report-draft" && failure?.error !== "auth_unavailable") {
      throw new Error(response.status === 401 ? "Sign in again to prepare this draft." :
        response.status === 400 ? "Klaro couldn’t identify the message for this report. Continue the conversation and try again." :
        "Klaro couldn’t load the report fields. Try preparing the draft again.");
    }
    throw new Error(failure?.error === "auth_unavailable" ? "The server couldn’t reach Clerk. Try again." :
      response.status === 401 ? "Sign in again to chat." : "Kwago is unavailable right now. Try again.");
  }

  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
  let buffer = "";
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += value;
      const lines = buffer.split("\n");
      buffer = lines.pop() ?? "";
      for (const line of lines) {
        if (!line) continue;
        const event = JSON.parse(line) as { type: string; text?: string; step?: string; replyId?: string; reportReady?: boolean; draft?: ReportDraft };
        if (event.type === "error") throw new Error(event.text);
        yield event;
        if (event.type === "done") return;
      }
    }
    throw new Error("The connection ended before Kwago finished. Try again.");
  } finally {
    await reader.cancel().catch(() => {});
  }
}

function paceSteps<Step extends string>(duration: Record<Step, number>, onStatus: (step: Step) => void) {
  let active: Step | undefined;
  let visibleUntil = 0;
  async function finish() {
    const remaining = visibleUntil - performance.now();
    if (remaining > 0) await new Promise<void>((resolve) => setTimeout(resolve, remaining));
  }
  return {
    finish,
    async show(step: Step) {
      if (step === active) return;
      await finish();
      active = step;
      visibleUntil = performance.now() + duration[step];
      onStatus(step);
    },
  };
}

export async function streamChat(
  { images, ...payload }: { threadId: string; messageId: string; text: string; images: readonly File[] },
  onStatus: (step: LookupStep) => void,
  onAccepted?: () => void,
) {
  const progress = paceSteps(lookupStepDuration, onStatus);
  let lookupStarted = false;
  for await (const event of chatEvents("/api/chat", payload, images)) {
    if (event.type === "accepted") onAccepted?.();
    if (event.type === "status" && (event.step === "lookup" ||
        (lookupStarted && (event.step === "review" || event.step === "save")))) {
      lookupStarted = true;
      await progress.show(event.step);
    }
    if (event.type === "done") {
      await progress.finish();
      return { replyId: event.replyId ?? null, reportReady: event.reportReady === true };
    }
  }
  return { replyId: null, reportReady: false };
}

export async function prepareReportDraft(
  threadId: string, replyId: string, images: readonly File[], onStatus: (step: ReportDraftStep) => void, signal: AbortSignal,
) {
  const progress = paceSteps(reportStepDuration, onStatus);
  for await (const event of chatEvents("/api/chat/report-draft", { threadId, replyId }, images, signal)) {
    if (event.type === "status" && (event.step === "report_read" || event.step === "report_extract" || event.step === "report_review")) {
      await progress.show(event.step);
    }
    if (event.type === "done" && event.draft) {
      await progress.finish();
      return event.draft;
    }
  }
  throw new Error("Klaro couldn’t prepare a draft.");
}

type LegacyConversation = { id: string; messages: string[]; checks?: Record<number, unknown> };

export async function importLocalChats(key: string, signal: AbortSignal) {
  const raw = localStorage.getItem(key);
  if (!raw) return false;
  const previous = JSON.parse(raw) as LegacyConversation[];
  if (!Array.isArray(previous)) throw new Error("The old chat history could not be read.");

  for (const conversation of previous.slice().reverse()) {
    for (let start = 0; start < conversation.messages.length; start += 40) {
      const messages = conversation.messages.slice(start, start + 40).map((text, offset) => {
        const index = start + offset;
        return { index, text, check: conversation.checks?.[index] };
      });
      await saveChat({ action: "import", threadId: conversation.id, messages }, signal);
    }
  }
  if (!signal.aborted && localStorage.getItem(key) === raw) localStorage.removeItem(key);
  return true;
}
