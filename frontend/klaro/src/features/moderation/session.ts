import "server-only";
import { cookies } from "next/headers";

export const moderatorCookie = "klaro_moderator_session";

export async function readModeratorToken() {
  const token = (await cookies()).get(moderatorCookie)?.value;
  return token && /^[0-9a-f]{64}$/.test(token) ? token : undefined;
}
