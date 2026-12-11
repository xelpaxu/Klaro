import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { z } from "zod";

export const paymentNumberSchema = z.string().max(64).trim()
  .transform((value) => value.replace(/[ -]/g, ""))
  .pipe(z.string().regex(/^(?:0|\+?63)9[0-9]{9}$/))
  .transform((value) => `+63${value.slice(-10)}`);

export function paymentIdentifier(number: string, secret: string) {
  return {
    digest: createHmac("sha256", secret).update(number).digest("hex"),
    maskedPaymentNumber: `09•••••${number.slice(-4)}`,
  };
}

const matches = z.array(z.object({
  source_platform: z.string(),
  summary: z.string(),
  report_count: z.number().int().positive().optional(),
})).max(1);

export async function checkPaymentNumber(paymentNumber: string) {
  const parsed = paymentNumberSchema.safeParse(paymentNumber);
  if (!parsed.success) return { status: "invalid_request" } as const;

  const url = process.env.SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY;
  const secret = process.env.PAYMENT_LOOKUP_HMAC_SECRET;
  if (!url || !key || !secret) return { status: "check_unavailable" } as const;

  const { digest, maskedPaymentNumber } = paymentIdentifier(parsed.data, secret);

  try {
    const options: RequestInit = {
      method: "POST",
      headers: { apikey: key, "Content-Type": "application/json" },
      body: JSON.stringify({ payment_digest: digest }),
      cache: "no-store",
      signal: AbortSignal.timeout(5000),
    };
    let response = await fetch(new URL("/rest/v1/rpc/klaro_check_payment_with_count", url), options);
    if (response.status === 404 && (await response.json().catch(() => null))?.code === "PGRST202") {
      response = await fetch(new URL("/rest/v1/rpc/klaro_check_payment", url), options);
    }
    if (!response.ok) return { status: "check_unavailable" } as const;

    const [report] = matches.parse(await response.json());
    if (!report) return { status: "no_reviewed_match", maskedPaymentNumber } as const;
    return {
      status: "reviewed_report_match",
      maskedPaymentNumber,
      reportCount: report.report_count,
      report: { sourcePlatform: report.source_platform, summary: report.summary },
    } as const;
  } catch {
    return { status: "check_unavailable" } as const;
  }
}

const requests = new Map<string, number>();
let currentMinute = -1;

export function allowPaymentCheck(client: string, limit: number) {
  const minute = Math.floor(Date.now() / 60_000);
  if (minute !== currentMinute) {
    requests.clear();
    currentMinute = minute;
  }
  const count = requests.get(client) ?? 0;
  if (count >= limit) return false;
  requests.set(client, count + 1);
  return true;
}

const statusCodes = {
  invalid_request: 400,
  check_unavailable: 503,
  no_reviewed_match: 200,
  reviewed_report_match: 200,
} as const;

export async function handlePaymentCheck(request: Request, access: "guest" | "partner") {
  const headers = { "Cache-Control": "no-store" };
  if (access === "partner") {
    const key = process.env.KLARO_PARTNER_API_KEY;
    const supplied = request.headers.get("authorization") ?? "";
    const hash = (value: string) => createHash("sha256").update(value).digest();
    if (!key || !timingSafeEqual(hash(supplied), hash(`Bearer ${key}`))) {
      return Response.json({ status: "unauthorized" }, { status: 401, headers });
    }
  }

  const ip = access === "guest" && process.env.VERCEL === "1"
    ? request.headers.get("x-vercel-forwarded-for")
    : null;
  const client = `${access}:${ip ?? "shared"}`;
  if (!allowPaymentCheck(client, access === "guest" ? 30 : 120)) {
    return Response.json({ status: "rate_limited" }, {
      status: 429,
      headers: { ...headers, "Retry-After": String(60 - Math.floor(Date.now() / 1000) % 60) },
    });
  }

  const body = await request.json().catch(() => null);
  const requestBody = z.object({ paymentNumber: z.string() }).strict().safeParse(body);
  if (!requestBody.success) {
    return Response.json({ status: "invalid_request" }, { status: 400, headers });
  }
  const result = await checkPaymentNumber(requestBody.data.paymentNumber);
  return Response.json(result, { status: statusCodes[result.status], headers });
}
