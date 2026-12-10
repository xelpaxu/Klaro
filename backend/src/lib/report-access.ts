import { verifyToken } from "@clerk/backend";
import { TokenVerificationErrorReason } from "@clerk/backend/errors";

export function reply(data: unknown, status = 200) {
  return Response.json(data, { status, headers: { "Cache-Control": "private, no-store" } });
}

export async function reportContext(request: Request) {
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
  } catch (error) {
    if (error instanceof Error && "reason" in error
      && error.reason === TokenVerificationErrorReason.RemoteJWKFailedToLoad) {
      return { error: reply({ error: "auth_unavailable" }, 503) };
    }
    return { error: reply({ error: "unauthorized" }, 401) };
  }
}

export type ReportStorage = { supabaseKey: string; supabaseUrl: string };

export async function supabaseRequest(
  context: ReportStorage,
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

export function reportRpc(context: ReportStorage, name: string, body: object) {
  return supabaseRequest(context, `/rest/v1/rpc/${name}`, JSON.stringify(body), "application/json");
}

export function readReportEvidence(context: ReportStorage, path: string) {
  const object = path.split("/").map(encodeURIComponent).join("/");
  return fetch(new URL(`/storage/v1/object/authenticated/klaro-report-evidence/${object}`, context.supabaseUrl), {
    headers: { apikey: context.supabaseKey },
    cache: "no-store",
    signal: AbortSignal.timeout(8000),
  });
}
