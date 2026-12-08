import { NextResponse, type NextRequest } from "next/server";
import { readServiceMode } from "@/lib/service-mode";

export async function proxy(request: NextRequest) {
  if (request.nextUrl.pathname === "/api/health") return NextResponse.next();
  const mode = await readServiceMode();
  if (mode && mode !== "paused") return NextResponse.next();

  const status = mode === "paused" ? "service_paused" : "service_status_unavailable";
  return NextResponse.json({ error: status, status }, {
    status: 503, headers: { "Cache-Control": "private, no-store" },
  });
}

export const config = { matcher: ["/api/:path*"] };
