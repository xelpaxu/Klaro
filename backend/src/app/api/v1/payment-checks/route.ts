import { handlePartnerPaymentCheck } from "@/lib/payment-check";

export async function POST(request: Request) {
  return handlePartnerPaymentCheck(request);
}
