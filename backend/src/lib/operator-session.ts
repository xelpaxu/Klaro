import type { NextRequest } from "next/server";

export const operatorCookie = "klaro_operator_session";

export function operatorRequest(request: NextRequest) {
  const token = request.cookies.get(operatorCookie)?.value;
  const headers = token ? { Authorization: `Bearer ${token}` } : undefined;
  return new Request(request.url, { headers });
}

export function isOperatorOrigin(request: NextRequest) {
  return request.headers.get("origin") === request.nextUrl.origin;
}
