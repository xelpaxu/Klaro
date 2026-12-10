import { auth } from "@clerk/nextjs/server";
import { fetchKlaroApi } from "@/lib/klaro-api";

const headers = { "Cache-Control": "private, no-store, no-transform" };

export async function relayChat(request: Request, path: "/api/chat" | "/api/chat/report-draft") {
  if (request.headers.get("origin") !== (process.env.KLARO_WEB_ORIGIN ?? "http://localhost:3000")) {
    return Response.json({ error: "forbidden" }, { status: 403, headers });
  }

  try {
    const session = await auth();
    const token = session.userId ? await session.getToken() : null;
    if (!token) return Response.json({ error: "unauthorized" }, { status: 401, headers });

    const contentType = request.headers.get("content-type") ?? "";
    const multipart = contentType.startsWith("multipart/form-data;");
    const limit = multipart ? 3_200_000 : 16_000;
    const error = multipart ? "invalid_images" : "invalid_request";
    if (Number(request.headers.get("content-length")) > limit) return Response.json({ error }, { status: 400, headers });
    const body = await request.arrayBuffer();
    if (body.byteLength > limit) return Response.json({ error }, { status: 400, headers });

    const endpoint = new URL(path, process.env.KLARO_API_URL ?? "http://localhost:3001");
    const upstream = await fetchKlaroApi(endpoint, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": multipart ? contentType : "application/json" },
      body,
      cache: "no-store",
      signal: AbortSignal.any([request.signal, AbortSignal.timeout(55_000)]),
    });
    return new Response(upstream.body, { status: upstream.status, headers: {
      ...headers,
      "Content-Type": upstream.headers.get("Content-Type") ?? "application/json",
      "X-Accel-Buffering": "no",
    } });
  } catch {
    return Response.json({ error: "unavailable" }, { status: 503, headers });
  }
}
