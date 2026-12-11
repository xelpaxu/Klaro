import { createHmac } from "node:crypto";
import { z } from "zod";
import { allowPaymentCheck } from "./payment-check";

const labels = { email: "Email address", username: "Username", website: "Website" } as const;
type IdentifierKind = keyof typeof labels;

function platformScope(value: string) {
  const platform = value.trim().toLowerCase();
  const aliases = [
    [/\b(?:facebook|fb|messenger)\b/, "facebook"], [/\b(?:instagram|ig)\b/, "instagram"],
    [/^(?:x|x\.com)$|\btwitter\b/, "x"], [/\b(?:tiktok|tik tok)\b/, "tiktok"],
  ] as const;
  return aliases.find(([pattern]) => pattern.test(platform))?.[1] ?? platform.replace(/\s+/g, " ");
}

export function normalizeScamIdentifier(kind: IdentifierKind, input: string, platform = "") {
  const value = input.trim().toLowerCase();
  if (value.length > 320) return null;
  if (kind === "email") {
    if (!z.email().safeParse(value).success) return null;
    const at = value.lastIndexOf("@");
    return { key: value, masked: `${value[0]}•••@${value.slice(at + 1)}` };
  }
  if (kind === "username") {
    const handle = value.replace(/^@/, "");
    const scope = platformScope(platform);
    if (!/^[a-z0-9_.-]{1,64}$/.test(handle) || !scope || scope.length > 80) return null;
    return { key: JSON.stringify([scope, handle]), masked: `@${handle[0]}••• on ${platform.trim()}` };
  }
  try {
    const url = new URL(/^https?:\/\//.test(value) ? value : `https://${value}`);
    const host = url.hostname.replace(/^www\./, "").replace(/\.$/, "");
    if (!["https:", "http:"].includes(url.protocol) || url.username || url.password ||
        !/^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z][a-z0-9-]{1,62}$/.test(host)) return null;
    return { key: host, masked: host };
  } catch {
    return null;
  }
}

export function scamIdentifierDigest(kind: IdentifierKind, key: string, secret: string) {
  return createHmac("sha256", secret).update(JSON.stringify(["klaro-scam-identifier-v1", kind, key])).digest("hex");
}

export function parseScamCheck(text: string) {
  const command = /^(?:(?:can you|please)\s+)?(?:check|verify|paki-?check)\s+(?:(email|username|website)\s+)?(.+?)\s*\??$/i.exec(text);
  if (!command) return null;
  const [, namedKind, raw] = command;
  const handle = /^(@?[a-z0-9_.-]+)\s+on\s+(.+)$/i.exec(raw);
  const kind = namedKind?.toLowerCase() as IdentifierKind | undefined
    ?? (handle ? "username" : z.email().safeParse(raw).success ? "email"
      : /\.(?:[a-z]{2,}|xn--[a-z0-9-]+)(?:[/:?#]|$)/i.test(raw) && !raw.startsWith("@") ? "website" : undefined);
  if (!kind) return null;
  return { kind, label: labels[kind], identifier: normalizeScamIdentifier(kind, handle?.[1] ?? raw, handle?.[2]) };
}

export const scamPatterns = [
  "Advance fee", "Moved off-platform", "Fake payment receipt", "Credential phishing", "Impersonation",
] as const;

export function detectScamPatterns(text: string) {
  const cues = [
    /\b(?:upfront (?:fee|payment)|advance (?:fee|payment)|(?:registration|processing|release) fee)\b/i,
    /\b(?:outside (?:the app|the platform|marketplace)|off[- ]platform|bypass(?:ed)? (?:checkout|escrow))\b/i,
    /\b(?:fake|forged|edited|fabricated)\s+(?:payment\s+)?(?:receipt|proof of payment|transfer screenshot)\b/i,
    /\b(?:phishing|asked for (?:an? |my |the )?(?:otp|password|verification code)|fake login)\b/i,
    /\b(?:impersonat(?:ed|es|ing|ion)|pretend(?:ed|s|ing) to be|posing as)\b/i,
  ];
  return scamPatterns.filter((_, index) => cues[index].test(text));
}

export const scamReportSchema = z.object({
  sourcePlatform: z.string().max(80),
  summary: z.string().max(500),
  patterns: z.array(z.enum(scamPatterns)).max(scamPatterns.length),
});
const databaseRows = z.array(z.object({
  source_platform: scamReportSchema.shape.sourcePlatform,
  summary: scamReportSchema.shape.summary,
  patterns: scamReportSchema.shape.patterns,
})).max(1);

export async function lookupScamReport(owner: string, digest: string | null, patterns: readonly string[]) {
  if (!allowPaymentCheck(`chat:${owner}`, 30)) return undefined;
  const endpoint = process.env.SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!endpoint || !key) return undefined;
  try {
    const response = await fetch(new URL("/rest/v1/rpc/klaro_check_scam_report", endpoint), {
      method: "POST", headers: { apikey: key, "Content-Type": "application/json" },
      body: JSON.stringify({ identifier_digest: digest, query_patterns: patterns }),
      cache: "no-store", signal: AbortSignal.timeout(5000),
    });
    if (!response.ok) return undefined;
    const [row] = databaseRows.parse(await response.json());
    return row ? { sourcePlatform: row.source_platform, summary: row.summary, patterns: row.patterns } : null;
  } catch {
    return undefined;
  }
}
