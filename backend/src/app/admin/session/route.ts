import { NextResponse, type NextRequest } from "next/server";
import { loginModerator, logoutModerator } from "@/lib/moderation-session";
import { isOperatorOrigin, operatorCookie, operatorRequest } from "@/lib/operator-session";
import { reply } from "@/lib/report-access";

const headers = { "Cache-Control": "private, no-store" };

async function session(request: NextRequest) {
  if (!isOperatorOrigin(request)) return reply({ error: "forbidden" }, 403);
  const signingIn = request.method === "POST";
  const result = signingIn ? await loginModerator(request) : await logoutModerator(operatorRequest(request));
  if (!result.ok) return result;

  const cookie = {
    httpOnly: true,
    sameSite: "strict" as const,
    secure: request.nextUrl.protocol === "https:",
    path: "/admin",
  };
  const response = NextResponse.json({ signedIn: signingIn }, { headers });
  if (signingIn) {
    const { token } = await result.json();
    if (typeof token !== "string" || !/^[0-9a-f]{64}$/.test(token)) return reply({ error: "unavailable" }, 503);
    response.cookies.set(operatorCookie, token, { ...cookie, maxAge: 8 * 60 * 60 });
  } else {
    response.cookies.set(operatorCookie, "", { ...cookie, maxAge: 0 });
  }
  return response;
}

export { session as POST, session as DELETE };
