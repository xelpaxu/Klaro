import { auth } from "@clerk/nextjs/server";
import { fetchKlaroApi } from "@/lib/klaro-api";

const headers = { "Cache-Control": "private, no-store" };

async function relay(request: Request) {
  const writing = request.method === "POST";
  if (writing && request.headers.get("origin") !== (process.env.KLARO_WEB_ORIGIN ?? "http://localhost:3000")) {
    return Response.json({ error: "forbidden" }, { status: 403, headers });
  }

  try {
    const session = await auth();
    const token = session.userId ? await session.getToken() : null;
    if (!token) return Response.json({ error: "unauthorized" }, { status: 401, headers });

    const endpoint = new URL("/api/chat/history", process.env.KLARO_API_URL ?? "http://localhost:3001");
    endpoint.search = new URL(request.url).search;
    const forwarded = new Headers({ Authorization: `Bearer ${token}` });
    const body = writing ? await request.arrayBuffer() : undefined;
    if (body && body.byteLength > 480_000) return Response.json({ error: "invalid_request" }, { status: 400, headers });
    if (writing) forwarded.set("Content-Type", "application/json");
    const response = await fetchKlaroApi(endpoint, {
      method: request.method, body, headers: forwarded, cache: "no-store", signal: AbortSignal.timeout(20_000),
    });
    return Response.json(await response.json(), { status: response.status, headers });
  } catch {
    return Response.json({ error: "unavailable" }, { status: 503, headers });
  }
}

export { relay as GET, relay as POST };
