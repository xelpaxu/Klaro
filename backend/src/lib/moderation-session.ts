import { randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { moderationStorage, moderationToken, sessionHash } from "@/lib/moderation-auth";
import { reply, reportRpc } from "@/lib/report-access";

const credentials = z.object({
  username: z.string().trim().toLowerCase().regex(/^[a-z0-9][a-z0-9_.-]{2,31}$/),
  password: z.string().min(1).max(256),
});
const dummyHash = "0".repeat(32) + ":" + "0".repeat(128);
const scryptOptions = { N: 65536, r: 8, p: 2, maxmem: 80 * 1024 * 1024 };

function derivePassword(password: string, salt: Buffer) {
  return new Promise<Buffer>((resolve, reject) => {
    scrypt(password, salt, 64, scryptOptions, (error, key) => {
      if (error) reject(error);
      else resolve(key);
    });
  });
}

export async function loginModerator(request: Request) {
  if (Number(request.headers.get("content-length")) > 2048) return reply({ error: "invalid_request" }, 400);
  const parsed = credentials.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return reply({ error: "invalid_credentials" }, 401);
  const storage = moderationStorage();
  if (!storage) return reply({ error: "unavailable" }, 503);

  try {
    const candidate = await reportRpc(storage, "klaro_moderation_login_candidate", { login_name: parsed.data.username });
    if (!candidate.ok) return reply({ error: "unavailable" }, 503);
    const account: { id?: string; hash?: string; limited?: boolean } = await candidate.json();
    if (account.limited) return reply({ error: "rate_limited" }, 429);
    const [salt, expected] = (account.hash ?? dummyHash).split(":");
    const actual = await derivePassword(parsed.data.password, Buffer.from(salt, "hex"));
    if (!timingSafeEqual(actual, Buffer.from(expected, "hex")) || !account.id || !account.hash) {
      return reply({ error: "invalid_credentials" }, 401);
    }

    const token = randomBytes(32).toString("hex");
    const saved = await reportRpc(storage, "klaro_start_moderation_session", {
      admin_id: account.id, verified_hash: account.hash, session_hash: sessionHash(token),
    });
    if (saved.ok && await saved.json() === true) return reply({ token });
  } catch {
    // Keep credential and storage details out of responses.
  }
  return reply({ error: "unavailable" }, 503);
}

export async function logoutModerator(request: Request) {
  const token = moderationToken(request);
  if (!token) return reply({ signedOut: true });
  const storage = moderationStorage();
  if (!storage) return reply({ error: "unavailable" }, 503);

  try {
    const result = await reportRpc(storage, "klaro_end_moderation_session", { session_hash: sessionHash(token) });
    if (result.ok) return reply({ signedOut: true });
  } catch {
    // The caller can retry revoking the session.
  }
  return reply({ error: "unavailable" }, 503);
}
