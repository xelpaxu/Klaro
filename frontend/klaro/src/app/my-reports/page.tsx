import { ClerkProvider } from "@clerk/nextjs";
import type { Metadata } from "next";
import WorkspaceShell from "@/components/workspace-shell";
import Reports from "./reports";

export const metadata: Metadata = { title: "My Reports | Klaro" };

export default function MyReportsPage() {
  const configured = Boolean(process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY && process.env.CLERK_SECRET_KEY);
  return (
    <WorkspaceShell>
      <div className="reports-page">
        <header data-intro>
          <h1>My Reports</h1>
          <p>Submit a report and track the review status of your previous submissions.</p>
        </header>
        <div data-intro>
          {configured ? (
            <ClerkProvider signInUrl="/sign-in" afterSignOutUrl="/">
              <Reports />
            </ClerkProvider>
          ) : (
            <div className="klaro-panel">
              <h2 className="mb-2 text-xl">Sign-in is temporarily unavailable</h2>
              <p className="klaro-muted">Try again later to submit or view your reports.</p>
            </div>
          )}
        </div>
      </div>
    </WorkspaceShell>
  );
}
