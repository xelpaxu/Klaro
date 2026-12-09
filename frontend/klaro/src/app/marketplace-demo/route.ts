import { redirect } from "next/navigation";

export function GET() {
  redirect(new URL("/checkout", process.env.NEXT_PUBLIC_MARKETPLACE_URL ?? "http://localhost:3002").href);
}
