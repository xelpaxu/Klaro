import { handlePaymentCheck } from "@/lib/payment-check";

export async function POST(request: Request) {
  return handlePaymentCheck(request, "partner");
}
