import { ClerkProvider } from "@clerk/nextjs";
import type { Metadata } from "next";
import ChatWorkspace from "./chat-draft";

export const metadata: Metadata = { title: "Kwago Chat | Klaro" };

export default function KwagoChatPage() {
  return (
    <ClerkProvider signInUrl="/sign-in" afterSignOutUrl="/">
      <ChatWorkspace />
    </ClerkProvider>
  );
}
