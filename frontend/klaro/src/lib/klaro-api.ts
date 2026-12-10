import "server-only";

export async function fetchKlaroApi(endpoint: URL, init: RequestInit) {
  const url = process.env.KLARO_STATUS_SUPABASE_URL;
  const key = process.env.KLARO_STATUS_SUPABASE_KEY;
  if (url && key) {
    try {
      const status = await fetch(new URL("/rest/v1/rpc/klaro_service_mode", url), {
        method: "POST",
        headers: { apikey: key, "Content-Type": "application/json" },
        body: "{}",
        cache: "no-store",
        signal: AbortSignal.timeout(2000),
      });
      if (status.ok && await status.json() === "paused") {
        return Response.json({ status: "service_paused", error: "service_paused" }, {
          status: 503, headers: { "Cache-Control": "private, no-store" },
        });
      }
    } catch {
      // The backend also checks the mode before handling a forwarded request.
    }
  }
  return fetch(endpoint, init);
}
