import { relayChat } from "@/features/chat/relay-chat";

export const maxDuration = 60;

export function POST(request: Request) {
  return relayChat(request, "/api/chat/report-draft");
}
