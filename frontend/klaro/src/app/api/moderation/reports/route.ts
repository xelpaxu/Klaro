import { readModeratorToken } from "@/features/moderation/session";
import { fetchKlaroApi } from "@/lib/klaro-api";

const headers = { "Cache-Control": "private, no-store" };

async function relay(request: Request) {
  const writing = request.method === "PATCH";
  if (writing && request.headers.get("origin") !== (process.env.KLARO_WEB_ORIGIN ?? "http://localhost:3000")) {
    return Response.json({ error: "forbidden" }, { status: 403, headers });
  }

  try {
    const token = await readModeratorToken();
    if (!token) return Response.json({ error: "unauthorized" }, { status: 401, headers });

    const endpoint = new URL("/api/moderation/reports", process.env.KLARO_API_URL ?? "http://localhost:3001");
    endpoint.search = new URL(request.url).search;
    const forwarded = new Headers({ Authorization: `Bearer ${token}` });
    const body = writing ? await request.text() : undefined;
    if (body && body.length > 3000) return Response.json({ error: "invalid_request" }, { status: 400, headers });
    if (writing) forwarded.set("Content-Type", "application/json");
    const response = await fetchKlaroApi(endpoint, {
      method: request.method, headers: forwarded, body, cache: "no-store", signal: AbortSignal.timeout(20_000),
    });
    return new Response(response.body, { status: response.status, headers: {
      ...headers,
      "Content-Type": response.headers.get("Content-Type") ?? "application/octet-stream",
      "Cross-Origin-Resource-Policy": "same-origin",
      "X-Content-Type-Options": "nosniff",
    } });
  } catch {
    return Response.json({ error: "unavailable" }, { status: 503, headers });
  }
}

export { relay as GET, relay as PATCH };
