import { createHash } from "node:crypto";
import { reply, reportRpc } from "@/lib/report-access";

export function moderationStorage() {
  const supabaseKey = process.env.SUPABASE_SECRET_KEY;
  const supabaseUrl = process.env.SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL;
  return supabaseKey && supabaseUrl ? { supabaseKey, supabaseUrl } : null;
}

export function sessionHash(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

export function moderationToken(request: Request) {
  return request.headers.get("authorization")?.match(/^Bearer ([0-9a-f]{64})$/)?.[1];
}

export async function moderatorContext(request: Request) {
  const token = moderationToken(request);
  if (!token) return { error: reply({ error: "unauthorized" }, 401) };
  const storage = moderationStorage();
  if (!storage) return { error: reply({ error: "unavailable" }, 503) };

  try {
    const response = await reportRpc(storage, "klaro_moderation_session_owner", { session_hash: sessionHash(token) });
    if (response.ok) {
      const owner = await response.json();
      if (typeof owner === "string") return { ...storage, owner };
      return { error: reply({ error: "unauthorized" }, 401) };
    }
  } catch {
    // An unavailable session store cannot authorize a request.
  }
  return { error: reply({ error: "auth_unavailable" }, 503) };
}
