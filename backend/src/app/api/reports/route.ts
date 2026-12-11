import { after } from "next/server";
import { reply, reportContext, supabaseRequest } from "@/lib/report-access";
import { triageReport } from "@/lib/report-triage";
import { createHash, createHmac } from "node:crypto";
import { isEvidenceImage } from "@/lib/evidence-image";
import { z } from "zod";
import { paymentIdentifier, paymentNumberSchema } from "@/lib/payment-check";
import { encryptReportRecipient } from "@/lib/private-report-recipient";
import { reportIncidentSchema } from "@/lib/report-incident";
import { detectScamPatterns, normalizeScamIdentifier, scamIdentifierDigest } from "@/lib/scam-lookup";

export const maxDuration = 60;

const submissionSchema = reportIncidentSchema.partial().extend({
  submission: z.uuid(),
  platform: z.string().trim().min(1).max(80),
  details: z.string().trim().min(1).max(3000),
  paymentNumber: z.union([z.literal(""), paymentNumberSchema]),
  conversationExcerpt: z.string().trim().max(6000).optional().default(""),
  scamEmail: z.string().trim().max(320).optional(),
  scamUsername: z.string().trim().max(64).optional(),
  scamWebsite: z.string().trim().max(320).optional(),
});

export async function GET(request: Request) {
  const context = await reportContext(request);
  if (context.error) return context.error;
  const before = z.uuid().nullable().safeParse(new URL(request.url).searchParams.get("before"));
  if (!before.success) return reply({ error: "invalid_request" }, 400);

  try {
    const result = await supabaseRequest(context, "/rest/v1/rpc/klaro_my_reports",
      JSON.stringify({ report_owner: context.owner, before_id: before.data }), "application/json");
    if (result.ok) {
      const rows = await result.json();
      return reply({ reports: rows.slice(0, 20), next: rows.length > 20 ? rows[19].id : null });
    }
  } catch {
    // Fall through to the unavailable response.
  }
  return reply({ error: "unavailable" }, 503);
}

export async function POST(request: Request) {
  const context = await reportContext(request);
  if (context.error) return context.error;
  const secret = process.env.PAYMENT_LOOKUP_HMAC_SECRET;
  if (!secret) return reply({ error: "unavailable" }, 503);

  const form = await request.formData().catch(() => null);
  if (!form) return reply({ error: "invalid_request" }, 400);
  const parsed = submissionSchema.safeParse(Object.fromEntries(form));
  const evidence = form.get("evidence");
  if (!parsed.success || (evidence !== null && !(evidence instanceof File))) {
    return reply({ error: "invalid_request" }, 400);
  }
  const file = evidence?.size ? evidence : null;
  if (file && !(await isEvidenceImage(file))) {
    return reply({ error: "invalid_evidence" }, 400);
  }

  const { submission, platform, details, paymentNumber, conversationExcerpt, scamEmail, scamUsername, scamWebsite, ...incidentInputs } = parsed.data;
  const incident = Object.fromEntries(Object.entries(incidentInputs).filter(([, value]) => Boolean(value)));
  const patterns = detectScamPatterns([details, conversationExcerpt].join("\n"));
  const digests: string[] = [];
  const identifiers: string[] = [];
  for (const [kind, value] of [["email", scamEmail], ["username", scamUsername], ["website", scamWebsite]] as const) {
    if (!value) continue;
    const identifier = normalizeScamIdentifier(kind, value, platform);
    if (!identifier) return reply({ error: "invalid_scam_identifier" }, 400);
    digests.push(scamIdentifierDigest(kind, identifier.key, secret));
    identifiers.push(identifier.masked);
  }
  const payment = paymentNumber ? paymentIdentifier(paymentNumber, secret) : null;
  const evidenceDigest = file ? createHash("sha256").update(Buffer.from(await file.arrayBuffer())).digest("hex") : null;
  const fingerprintFields: unknown[] = [platform, details, payment?.digest, file?.type, evidenceDigest];
  if (conversationExcerpt) fingerprintFields.push(conversationExcerpt);
  if (Object.keys(incident).length) fingerprintFields.push({ incident });
  if (digests.length) fingerprintFields.push({ digests });
  const fingerprint = createHmac("sha256", secret).update(JSON.stringify(fingerprintFields)).digest("hex");
  const evidencePath = file ? `${context.owner}/${submission}/${evidenceDigest}` : null;
  try {
    if (file && evidencePath) {
      const uploaded = await supabaseRequest(context, `/storage/v1/object/klaro-report-evidence/${evidencePath}`, file, file.type);
      if (!uploaded.ok) {
        const failure = await uploaded.json().catch(() => null);
        if (uploaded.status !== 409 && failure?.error !== "Duplicate") return reply({ error: "unavailable" }, 503);
      }
    }
    const result = await supabaseRequest(context, "/rest/v1/rpc/klaro_submit_report_with_signals", JSON.stringify({
      report_owner: context.owner, submission, fingerprint, platform, details,
      payment_digest: payment?.digest ?? null, masked_number: payment?.maskedPaymentNumber ?? null,
      evidence_path: evidencePath, evidence_type: file?.type ?? null, evidence_size: file?.size ?? null,
      conversation_excerpt: conversationExcerpt,
      recipient_ciphertext: paymentNumber ? encryptReportRecipient(paymentNumber, secret) : null,
      incident_fields: { ...incident, ...(patterns.length || identifiers.length ? { patterns, identifiers } : {}) },
      signal_digests: digests, signal_patterns: patterns,
    }), "application/json");
    if (result.ok) {
      const [saved] = await result.json();
      if (!saved.payload_matches) return reply({ error: "submission_conflict" }, 409);
      if (process.env.GEMINI_API_KEY && saved.status === "pending") {
        after(() => triageReport(context, saved.reference, false));
      }
      return reply({ reference: saved.reference, status: saved.status });
    }
  } catch {
    // The same submission ID and object path allow a retry after a transient failure.
  }
  return reply({ error: "unavailable" }, 503);
}
