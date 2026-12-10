import { fetchKlaroApi } from "@/lib/klaro-api";

export async function POST(request: Request) {
  const headers = { "Cache-Control": "no-store" };
  const body = await request.json().catch(() => null);
  if (typeof body?.paymentNumber !== "string" || body.paymentNumber.length > 64) {
    return Response.json({ status: "invalid_request" }, { status: 400, headers });
  }

  try {
    const origin = process.env.KLARO_API_URL ?? "http://localhost:3001";
    const upstream = await fetchKlaroApi(new URL("/api/checks/payment", origin), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ paymentNumber: body.paymentNumber }),
      cache: "no-store",
      signal: AbortSignal.timeout(8000),
    });

    if ([200, 400, 429].includes(upstream.status)) {
      const retryAfter = upstream.headers.get("Retry-After");
      return Response.json(await upstream.json(), {
        status: upstream.status,
        headers: retryAfter ? { ...headers, "Retry-After": retryAfter } : headers,
      });
    }
    if (upstream.status === 503 && (await upstream.json().catch(() => null))?.status === "service_paused") {
      return Response.json({ status: "service_paused" }, { status: 503, headers });
    }
  } catch {
    // A failed upstream request is distinct from a completed lookup with no match.
  }

  return Response.json({ status: "check_unavailable" }, { status: 503, headers });
}
