import { chatEventStream } from "@/lib/chat-event-stream";
import { offTopicCategory, offTopicReply } from "@/lib/chat-scope";
import { readChatInput } from "@/lib/chat-input";
import { createHash } from "node:crypto";
import { z } from "zod";
import { ChatModelError, directPaymentLabel, generateChatReply, hasReportDraft, maskPaymentNumbers, parseDirectPaymentCheck } from "@/lib/kwago-chat";
import { reply, reportContext, reportRpc, type ReportStorage } from "@/lib/report-access";
import { parseScamCheck } from "@/lib/scam-lookup";

export const maxDuration = 60;

const turnSchema = z.object({
  threadId: z.uuid(),
  messageId: z.uuid(),
  text: z.string().trim().max(2000),
});

type SavedMessage = { id: string; role: "user" | "assistant"; body: string };

async function latestMessages(context: ReportStorage & { owner: string }, threadId: string) {
  const recent = await reportRpc(context, "klaro_chat_messages", {
    chat_owner: context.owner, thread_id: threadId, before_id: null,
  });
  if (!recent.ok) throw new Error("Chat context unavailable");
  return await recent.json() as SavedMessage[];
}

export async function POST(request: Request) {
  const context = await reportContext(request);
  if (context.error) return context.error;
  const input = await readChatInput(request);
  if (input.error) return reply({ error: input.error }, 400);
  const parsed = turnSchema.safeParse(input.fields);
  if (!parsed.success || (!parsed.data.text && !input.images.length)) return reply({ error: "invalid_request" }, 400);

  const { threadId, messageId, text } = parsed.data;
  const assistantId = createHash("sha256").update(`kwago-reply:${threadId}:${messageId}`).digest("hex")
    .slice(0, 32).replace(/^(........)(....)(....)(....)(............)$/, "$1-$2-$3-$4-$5");
  return chatEventStream(request, async (emit, signal) => {
    try {
      emit({ type: "status", text: "Saving your message…" });
      const paymentCheck = parseDirectPaymentCheck(text);
      const identifierCheck = paymentCheck ? null : parseScamCheck(text);
      const body = identifierCheck ? `Check ${identifierCheck.label.toLowerCase()}${identifierCheck.identifier ? ` · ${identifierCheck.identifier.masked}` : ""}`
        : paymentCheck ? directPaymentLabel(paymentCheck) : text ? maskPaymentNumbers(text) :
        `Shared ${input.images.length === 1 ? "a screenshot" : `${input.images.length} screenshots`} for review.`;
      const userSave = await reportRpc(context, "klaro_append_chat_messages", {
        chat_owner: context.owner, thread_id: threadId,
        entries: [{ id: messageId, role: "user", body }],
      });
      if (!userSave.ok) throw new Error("Chat write unavailable");
      if (await userSave.json() !== true) {
        emit({ type: "error", text: "This chat changed. Refresh it and try again." });
        return;
      }
      emit({ type: "accepted" });

      const rows = await latestMessages(context, threadId);
      const previous = rows.find(({ id }) => id === assistantId);
      if (previous) {
        emit({ type: "done", replyId: assistantId, reportReady: hasReportDraft(previous.body) });
        return;
      }
      const index = rows.findIndex(({ id }) => id === messageId);
      if (index < 0) throw new Error("Chat turn not found in recent messages");

      const history = rows.slice(index + 1, index + 9).reverse();
      const scopeCategory = !input.images.length && !paymentCheck && !identifierCheck ? offTopicCategory(text) : null;
      const response = scopeCategory ? { text: offTopicReply, finding: null } :
        await generateChatReply(context.owner, text, history, (status, step) => {
          emit({ type: "status", text: status, step });
        }, signal, input.images);
      if (signal.aborted) return;

      emit({ type: "status", text: "Saving Kwago’s reply…", step: "save" });
      const saved = await reportRpc(context, "klaro_append_chat_messages", {
        chat_owner: context.owner, thread_id: threadId,
        entries: [{ id: assistantId, role: "assistant", body: response.text, payment_check: response.finding }],
      });
      if (!saved.ok) throw new Error("Chat write unavailable");
      let reportReady = hasReportDraft(response.text);
      if (await saved.json() !== true) {
        const existing = (await latestMessages(context, threadId)).find(({ id }) => id === assistantId);
        if (!existing) throw new Error("Chat reply conflict");
        reportReady = hasReportDraft(existing.body);
      } else if (scopeCategory) {
        console.info(JSON.stringify({ event: "kwago_off_topic_blocked", category: scopeCategory }));
      }
      emit({ type: "done", replyId: assistantId, reportReady });
    } catch (error) {
      emit({ type: "error", text: error instanceof ChatModelError ? error.message : "Kwago couldn’t finish the reply. Try again." });
    }
  });
}
