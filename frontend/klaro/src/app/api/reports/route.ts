import { auth } from "@clerk/nextjs/server";
import { fetchKlaroApi } from "@/lib/klaro-api";

const headers = { "Cache-Control": "private, no-store" };

async function relay(request: Request) {
  if (!process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY || !process.env.CLERK_SECRET_KEY) {
    return Response.json({ error: "unavailable" }, { status: 503, headers });
  }

  const writing = request.method === "POST";
  if (writing && request.headers.get("origin") !== (process.env.KLARO_WEB_ORIGIN ?? "http://localhost:3000")) {
    return Response.json({ error: "unauthorized" }, { status: 403, headers });
  }

  try {
    const session = await auth();
    const token = session.userId ? await session.getToken() : null;
    if (!token) return Response.json({ error: "unauthorized" }, { status: 401, headers });
    const endpoint = new URL("/api/reports", process.env.KLARO_API_URL ?? "http://localhost:3001");
    endpoint.search = new URL(request.url).search;
    const forwarded = new Headers({ Authorization: `Bearer ${token}` });
    let body: ArrayBuffer | undefined;
    if (writing) {
      const contentType = request.headers.get("content-type");
      if (!contentType?.startsWith("multipart/form-data;")
        || Number(request.headers.get("content-length")) > 3_200_000) {
        return Response.json({ error: "invalid_evidence" }, { status: 400, headers });
      }
      body = await request.arrayBuffer();
      if (body.byteLength > 3_200_000) {
        return Response.json({ error: "invalid_evidence" }, { status: 400, headers });
      }
      forwarded.set("Content-Type", contentType);
    }
    const response = await fetchKlaroApi(endpoint, {
      method: request.method,
      headers: forwarded,
      body,
      cache: "no-store",
      signal: AbortSignal.timeout(20_000),
    });
    return Response.json(await response.json(), { status: response.status, headers });
  } catch {
    return Response.json({ error: "unavailable" }, { status: 503, headers });
  }
}

export { relay as GET, relay as POST };
