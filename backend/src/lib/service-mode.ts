import { z } from "zod";
import { moderationStorage } from "@/lib/moderation-auth";
import { reportRpc } from "@/lib/report-access";

export const serviceModeSchema = z.enum(["online", "ai_off", "paused"]);

export async function readServiceMode() {
  const storage = moderationStorage();
  if (!storage) return null;
  try {
    const response = await reportRpc(storage, "klaro_service_mode", {});
    if (response.ok) return serviceModeSchema.safeParse(await response.json()).data ?? null;
  } catch {
    // An unavailable setting cannot authorize new work.
  }
  return null;
}

export async function isGeminiEnabled() {
  return Boolean(process.env.GEMINI_API_KEY) && await readServiceMode() === "online";
}
