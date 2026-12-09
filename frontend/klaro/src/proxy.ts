import { clerkMiddleware, createRouteMatcher } from "@clerk/nextjs/server";
import { NextResponse, type NextFetchEvent, type NextRequest } from "next/server";

const isTool = createRouteMatcher(["/chat", "/quick-check", "/my-reports", "/marketplace-demo"]);
const isApi = createRouteMatcher(["/api/reports", "/api/checks/payment"]);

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

    if (isTool(request) && !userId) return redirectTo(request, "/sign-in");

    const path = request.nextUrl.pathname;
    if (userId && (path === "/" || path === "/sign-in" || path === "/sign-in/")) {
      return redirectTo(request, "/chat");
    }
  },
  {
    authorizedParties: [process.env.KLARO_WEB_ORIGIN ?? "http://localhost:3000"],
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
    "/", "/chat", "/quick-check", "/my-reports", "/sign-in/:path*",
    "/marketplace-demo", "/api/checks/payment", "/api/reports",
  ],
};
