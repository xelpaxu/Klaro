import { verifyToken } from "@clerk/backend";
import { createHash, createHmac } from "node:crypto";
import { z } from "zod";
import { paymentIdentifier, paymentNumberSchema } from "@/lib/payment-check";

const maxEvidenceSize = 3 * 1024 * 1024;
const evidenceSignatures: Record<string, (bytes: Buffer) => boolean> = {
  "image/png": (bytes) => bytes.subarray(0, 8).equals(Buffer.from("89504e470d0a1a0a", "hex")),
  "image/jpeg": (bytes) => bytes.subarray(0, 3).equals(Buffer.from("ffd8ff", "hex")),
  "image/webp": (bytes) => bytes.toString("ascii", 0, 4) === "RIFF" && bytes.toString("ascii", 8, 12) === "WEBP",
};
const submissionSchema = z.object({
  submission: z.uuid(),
  platform: z.string().trim().min(1).max(80),
  details: z.string().trim().min(1).max(3000),
  paymentNumber: z.union([z.literal(""), paymentNumberSchema]),
});

function reply(data: unknown, status = 200) {
  return Response.json(data, { status, headers: { "Cache-Control": "private, no-store" } });
}

async function reportContext(request: Request) {
  const origin = process.env.KLARO_WEB_ORIGIN ?? "http://localhost:3000";
  const secretKey = process.env.CLERK_SECRET_KEY;
  const supabaseKey = process.env.SUPABASE_SECRET_KEY;
  const supabaseUrl = process.env.SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!secretKey || !supabaseKey || !supabaseUrl) return { error: reply({ error: "unavailable" }, 503) };

  const token = request.headers.get("authorization")?.match(/^Bearer (\S+)$/)?.[1];
  if (!token) return { error: reply({ error: "unauthorized" }, 401) };
  try {
    const claims = await verifyToken(token, { secretKey, authorizedParties: [origin] });
    if (claims.azp !== origin || !claims.sub.startsWith("user_") || typeof claims.sid !== "string") {
      return { error: reply({ error: "unauthorized" }, 401) };
    }
    return { owner: claims.sub, supabaseKey, supabaseUrl };
  } catch {
    return { error: reply({ error: "unauthorized" }, 401) };
  }
}

async function supabaseRequest(
  context: { supabaseKey: string; supabaseUrl: string },
  path: string,
  body: BodyInit,
  contentType: string,
) {
  return fetch(new URL(path, context.supabaseUrl), {
    method: "POST",
    headers: { apikey: context.supabaseKey, "Content-Type": contentType },
    body,
    cache: "no-store",
    signal: AbortSignal.timeout(8000),
  });
}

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
  if (file && (file.size > maxEvidenceSize || !Object.hasOwn(evidenceSignatures, file.type)
    || !evidenceSignatures[file.type](Buffer.from(await file.slice(0, 12).arrayBuffer())))) {
    return reply({ error: "invalid_evidence" }, 400);
  }

  const { submission, platform, details, paymentNumber } = parsed.data;
  const payment = paymentNumber ? paymentIdentifier(paymentNumber, secret) : null;
  const evidenceDigest = file ? createHash("sha256").update(Buffer.from(await file.arrayBuffer())).digest("hex") : null;
  const fingerprint = createHmac("sha256", secret)
    .update(JSON.stringify([platform, details, payment?.digest, file?.type, evidenceDigest]))
    .digest("hex");
  const evidencePath = file ? `${context.owner}/${submission}/${evidenceDigest}` : null;
  try {
    if (file && evidencePath) {
      const uploaded = await supabaseRequest(context, `/storage/v1/object/klaro-report-evidence/${evidencePath}`, file, file.type);
      if (!uploaded.ok) {
        const failure = await uploaded.json().catch(() => null);
        if (uploaded.status !== 409 && failure?.error !== "Duplicate") return reply({ error: "unavailable" }, 503);
      }
    }
    const result = await supabaseRequest(context, "/rest/v1/rpc/klaro_submit_report", JSON.stringify({
      report_owner: context.owner, submission, fingerprint, platform, details,
      payment_digest: payment?.digest ?? null, masked_number: payment?.maskedPaymentNumber ?? null,
      evidence_path: evidencePath, evidence_type: file?.type ?? null, evidence_size: file?.size ?? null,
    }), "application/json");
    if (result.ok) {
      const [saved] = await result.json();
      if (!saved.payload_matches) return reply({ error: "submission_conflict" }, 409);
      return reply({ reference: saved.reference, status: saved.status });
    }
  } catch {
    // The same submission ID and object path allow a retry after a transient failure.
  }
  return reply({ error: "unavailable" }, 503);
}
