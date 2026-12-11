import { createHash } from "node:crypto";
import { z } from "zod";
import { chatPaymentLookup, directPaymentLabel, parseDirectPaymentCheck } from "@/lib/kwago-chat";
import { reply, reportContext, reportRpc } from "@/lib/report-access";

const masked = z.string().max(24).regex(/^09[^0-9]{3,12}\d{4}$/);
const checkSnapshot = z.discriminatedUnion("status", [
  z.object({
    status: z.literal("reviewed_report_match"),
    maskedPaymentNumber: masked,
    reportCount: z.number().int().positive().optional(),
    report: z.object({ sourcePlatform: z.string().max(80), summary: z.string().max(500) }),
  }),
  z.object({ status: z.literal("no_reviewed_match"), maskedPaymentNumber: masked }),
  z.object({ status: z.enum(["invalid_request", "rate_limited", "check_unavailable"]) }),
]);
const body = z.string().trim().min(1).max(2000);
const requestSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("send"), threadId: z.uuid(), messageId: z.uuid(), text: body }),
  z.object({
    action: z.literal("import"),
    threadId: z.uuid(),
    messages: z.array(z.object({
      index: z.number().int().nonnegative(),
      text: body,
      check: z.unknown().optional(),
    })).min(1).max(40),
  }),
]);
const threadQuery = z.object({ thread: z.uuid(), before: z.uuid().optional() });
const listQuery = z.object({
  q: z.string().trim().max(100).default(""),
  before: z.uuid().optional(),
  beforeTime: z.iso.datetime({ offset: true }).optional(),
}).refine(({ before, beforeTime }) => Boolean(before) === Boolean(beforeTime));

async function prepareMessage(owner: string, text: string) {
  const check = parseDirectPaymentCheck(text);
  if (!check) return { body: text, payment_check: null };
  return { body: directPaymentLabel(check), payment_check: await chatPaymentLookup(owner, check.number) };
}

export async function GET(request: Request) {
  const context = await reportContext(request);
  if (context.error) return context.error;
  const query = new URL(request.url).searchParams;
  try {
    if (query.has("thread")) {
      const parsed = threadQuery.safeParse(Object.fromEntries(query));
      if (!parsed.success) return reply({ error: "invalid_request" }, 400);
      const result = await reportRpc(context, "klaro_chat_messages", {
        chat_owner: context.owner, thread_id: parsed.data.thread, before_id: parsed.data.before ?? null,
      });
      if (result.ok) {
        const rows = await result.json();
        return reply({ messages: rows.slice(0, 30).reverse(), next: rows.length > 30 ? rows[29].id : null });
      }
    } else {
      const parsed = listQuery.safeParse(Object.fromEntries(query));
      if (!parsed.success) return reply({ error: "invalid_request" }, 400);
      const result = await reportRpc(context, "klaro_chat_conversations", {
        chat_owner: context.owner, before_time: parsed.data.beforeTime ?? null,
        before_id: parsed.data.before ?? null, search_text: parsed.data.q,
      });
      if (result.ok) {
        const rows = await result.json();
        const last = rows.length > 20 ? rows[19] : null;
        return reply({
          conversations: rows.slice(0, 20), next: last ? { id: last.id, time: last.updated_at } : null,
        });
      }
    }
  } catch {
    // Avoid exposing private upstream errors.
  }
  return reply({ error: "unavailable" }, 503);
}

export async function POST(request: Request) {
  const context = await reportContext(request);
  if (context.error) return context.error;
  const raw = await request.text().catch(() => "");
  if (Buffer.byteLength(raw) > 480_000) return reply({ error: "invalid_request" }, 400);
  let decoded: unknown;
  try { decoded = JSON.parse(raw); } catch { return reply({ error: "invalid_request" }, 400); }
  const parsed = requestSchema.safeParse(decoded);
  if (!parsed.success) return reply({ error: "invalid_request" }, 400);

  const data = parsed.data;
  try {
    const entries = data.action === "send"
      ? [{ id: data.messageId, role: "user", ...await prepareMessage(context.owner, data.text) }]
      : data.messages.map((message) => ({
          id: createHash("sha256").update(`legacy:${data.threadId}:${message.index}`).digest("hex").slice(0, 32),
          role: "user",
          body: message.text,
          payment_check: checkSnapshot.safeParse(message.check).data ?? null,
        }));
    const saved = await reportRpc(context, "klaro_append_chat_messages", {
      chat_owner: context.owner, thread_id: data.threadId, entries,
    });
    if (saved.ok) {
      return await saved.json() === true ? reply({ saved: true }) : reply({ error: "conflict" }, 409);
    }
  } catch {
    // The client can retry with the same IDs without duplicating saved messages.
  }
  return reply({ error: "unavailable" }, 503);
}
