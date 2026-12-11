import { after } from "next/server";
import { z } from "zod";
import { readReportEvidence, reply, reportRpc } from "@/lib/report-access";
import { moderatorContext } from "@/lib/moderation-auth";
import { triageReport } from "@/lib/report-triage";
import { isGeminiEnabled } from "@/lib/service-mode";
import { decryptReportRecipient } from "@/lib/private-report-recipient";
import { reportIncidentSchema } from "@/lib/report-incident";
import { scamPatterns } from "@/lib/scam-lookup";

export const maxDuration = 60;

const statusSchema = z.enum(["pending", "approved", "rejected", "needs_information", "paused"]);
const querySchema = z.object({ status: statusSchema.default("pending"), before: z.uuid().optional() });
const updateSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("triage"), reference: z.string().max(100) }),
  z.object({
    action: z.literal("review"), id: z.uuid(), version: z.number().int().min(0).max(2147483646),
    decision: z.enum(["approved", "rejected", "needs_information", "paused"]),
    reason: z.string().trim().min(1).max(1000),
    summary: z.string().trim().max(500).optional(),
  }),
]);

export async function GET(request: Request) {
  const context = await moderatorContext(request);
  if (context.error) return context.error;
  const query = new URL(request.url).searchParams;
  try {
    if (query.has("caseContext")) {
      const id = z.uuid().safeParse(query.get("caseContext"));
      if (!id.success) return reply({ error: "invalid_request" }, 400);
      const result = await reportRpc(context, "klaro_moderation_case_incident", { target: id.data });
      if (!result.ok) return reply({ error: "unavailable" }, 503);
      const [row] = await result.json();
      const secret = process.env.PAYMENT_LOOKUP_HMAC_SECRET;
      const recipient = row?.recipient_ciphertext && secret ? decryptReportRecipient(row.recipient_ciphertext, secret) : null;
      return reply({
        conversationExcerpt: row?.conversation_excerpt ?? "",
        recipient,
        recipientUnavailable: Boolean(row?.recipient_ciphertext && !recipient),
        incident: reportIncidentSchema.partial().safeParse(row?.incident_fields).data ?? {},
        patterns: z.array(z.enum(scamPatterns)).max(scamPatterns.length).safeParse(row?.incident_fields?.patterns).data ?? [],
        identifiers: z.array(z.string().max(340)).max(3).safeParse(row?.incident_fields?.identifiers).data ?? [],
      });
    }

    if (query.has("evidence")) {
      const id = z.uuid().safeParse(query.get("evidence"));
      if (!id.success) return reply({ error: "invalid_request" }, 400);
      const metadata = await reportRpc(context, "klaro_moderation_evidence", { target: id.data });
      if (!metadata.ok) return reply({ error: "unavailable" }, 503);
      const [file] = await metadata.json();
      if (!file) return reply({ error: "not_found" }, 404);
      const contentType = z.enum(["image/png", "image/jpeg", "image/webp"]).parse(file.content_type);
      const image = await readReportEvidence(context, file.object_path);
      if (!image.ok) return reply({ error: "evidence_unavailable" }, 503);
      return new Response(image.body, { headers: {
        "Content-Type": contentType,
        "Cache-Control": "private, no-store",
        "Cross-Origin-Resource-Policy": "same-origin",
        "X-Content-Type-Options": "nosniff",
      } });
    }

    const parsed = querySchema.safeParse(Object.fromEntries(query));
    if (!parsed.success) return reply({ error: "invalid_request" }, 400);
    const result = await reportRpc(context, "klaro_moderation_queue", {
      queue_status: parsed.data.status, before_id: parsed.data.before ?? null,
    });
    if (result.ok) {
      const reports = await result.json();
      return reply({
        reports: reports.slice(0, 20),
        next: reports.length > 20 ? reports[19].id : null,
        triageEnabled: await isGeminiEnabled(),
      });
    }
  } catch {
    // Private evidence and database failures must not leak upstream details.
  }
  return reply({ error: "unavailable" }, 503);
}

export async function PATCH(request: Request) {
  const context = await moderatorContext(request);
  if (context.error) return context.error;
  const parsed = updateSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return reply({ error: "invalid_request" }, 400);
  const update = parsed.data;

  if (update.action === "triage") {
    if (!await isGeminiEnabled()) return reply({ error: "triage_unavailable" }, 503);
    after(() => triageReport(context, update.reference, true));
    return reply({ status: "scheduled" }, 202);
  }

  const summary = update.decision === "approved" ? update.summary : null;
  if (update.decision === "approved" && (!summary || /(?:\d[\s()+.-]*){7}|\S+@\S+|https?:\/\//i.test(summary))) {
    return reply({ error: "invalid_public_summary" }, 400);
  }
  try {
    const result = await reportRpc(context, "klaro_review_report", {
      target: update.id, expected_version: update.version, reviewer: context.owner,
      decision: update.decision, reason: update.reason, summary,
    });
    if (result.ok) {
      return await result.json() === true
        ? reply({ status: update.decision })
        : reply({ error: "review_conflict" }, 409);
    }
  } catch {
    // The SQL function applies the decision and audit record atomically.
  }
  return reply({ error: "unavailable" }, 503);
}
