import { clerkMiddleware, createRouteMatcher } from "@clerk/nextjs/server";
import { NextResponse, type NextFetchEvent, type NextRequest } from "next/server";

const isTool = createRouteMatcher(["/chat", "/quick-check", "/my-reports", "/marketplace-demo"]);
const isApi = createRouteMatcher(["/api/reports", "/api/checks/payment", "/api/chat", "/api/chat/history", "/api/chat/report-draft"]);
const webOrigin = process.env.KLARO_WEB_ORIGIN ?? "http://localhost:3000";
const clerkProxyUrl = (process.env.NEXT_PUBLIC_CLERK_PROXY_URL ?? process.env.CLERK_PROXY_URL)?.replace(/\/$/, "");
const usesExplicitAppProxy = clerkProxyUrl === "/__clerk" || clerkProxyUrl === `${webOrigin}/__clerk`;

function redirectTo(request: NextRequest, path: string) {
  return NextResponse.redirect(new URL(path, request.url), {
    headers: { "Cache-Control": "private, no-store" },
  });
}

const clerk = clerkMiddleware(
  async (auth, request) => {
    const { userId } = await auth();

    if (isApi(request) && !userId) {
      return NextResponse.json({ status: "sign_in_required" }, { status: 401 });
    }

    const path = request.nextUrl.pathname;
    if (isTool(request) && !userId) return redirectTo(request, "/sign-in");

    if (userId && (path === "/sign-in" || path === "/sign-in/")) {
      return redirectTo(request, "/chat");
    }
  },
  {
    authorizedParties: [webOrigin],
    ...(usesExplicitAppProxy ? { frontendApiProxy: { enabled: (url: URL) => url.origin === webOrigin } } : {}),
  },
);

export default function proxy(request: NextRequest, event: NextFetchEvent) {
  if (!process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY || !process.env.CLERK_SECRET_KEY) {
    if (isApi(request)) {
      return NextResponse.json({ status: "sign_in_unavailable" }, { status: 503 });
    }

    return isTool(request) ? redirectTo(request, "/sign-in") : NextResponse.next();
  }
  return clerk(request, event);
}

export const config = {
  matcher: [
    "/", "/chat", "/quick-check", "/my-reports", "/sign-in/:path*", "/__clerk/:path*",
    "/marketplace-demo", "/api/checks/payment", "/api/reports", "/api/chat", "/api/chat/history", "/api/chat/report-draft",
  ],
};
