import { NextResponse } from "next/server";
import { moderatorCookie, readModeratorToken } from "@/features/moderation/session";
import { fetchKlaroApi } from "@/lib/klaro-api";

const headers = { "Cache-Control": "private, no-store" };
const lifetime = 8 * 60 * 60;

function reply(error: string, status: number) {
  return NextResponse.json({ error }, { status, headers });
}

async function relay(request: Request) {
  const origin = process.env.KLARO_WEB_ORIGIN ?? "http://localhost:3000";
  if (request.headers.get("origin") !== origin) return reply("forbidden", 403);
  const signingIn = request.method === "POST";
  const cookie = { httpOnly: true, sameSite: "strict" as const, secure: origin.startsWith("https:"), path: "/" };

  try {
    const forwarded = new Headers();
    let body: string | undefined;
    if (signingIn) {
      if (Number(request.headers.get("content-length")) > 2048) return reply("invalid_request", 400);
      body = await request.text();
      if (Buffer.byteLength(body) > 2048) return reply("invalid_request", 400);
      forwarded.set("Content-Type", "application/json");
    } else {
      const token = await readModeratorToken();
      if (token) forwarded.set("Authorization", `Bearer ${token}`);
    }

    const endpoint = new URL("/api/moderation/session", process.env.KLARO_API_URL ?? "http://localhost:3001");
    const result = await fetchKlaroApi(endpoint, {
      method: request.method, headers: forwarded, body, cache: "no-store", signal: AbortSignal.timeout(12_000),
    });
    if (!result.ok) {
      if (result.status === 503 && (await result.json().catch(() => null))?.error === "service_paused") {
        return reply("service_paused", 503);
      }
      return reply(result.status === 401 ? "invalid_credentials" : result.status === 429 ? "rate_limited" : "unavailable",
        result.status === 401 || result.status === 429 ? result.status : 503);
    }

    const response = NextResponse.json({ signedIn: signingIn }, { headers });
    if (signingIn) {
      const { token } = await result.json();
      if (typeof token !== "string" || !/^[0-9a-f]{64}$/.test(token)) return reply("unavailable", 503);
      response.cookies.set(moderatorCookie, token, { ...cookie, maxAge: lifetime });
    } else {
      response.cookies.set(moderatorCookie, "", { ...cookie, maxAge: 0 });
    }
    return response;
  } catch {
    return reply("unavailable", 503);
  }
}

export { relay as POST, relay as DELETE };
