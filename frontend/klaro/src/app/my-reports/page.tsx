import { ClerkProvider } from "@clerk/nextjs";
import Link from "next/link";
import WorkspaceShell from "@/components/workspace-shell";
import Reports from "./reports";

export default function MyReportsPage() {
  const configured = Boolean(process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY && process.env.CLERK_SECRET_KEY);
  return (
    <WorkspaceShell>
      <div className="workspace-grid">
        <div data-intro>
          <h1>My Reports</h1>
          <p>Share a suspicious encounter, attach evidence privately, and track the review from your account.</p>
        </div>
        <div data-intro>
          {configured ? (
            <ClerkProvider signInUrl="/sign-in" afterSignOutUrl="/">
              <Reports />
            </ClerkProvider>
          ) : (
            <div className="klaro-panel">
              <h2 className="mb-2 text-xl">Sign-in is temporarily unavailable</h2>
              <p className="klaro-muted mb-4">You can still check a payment recipient’s mobile number as a guest.</p>
              <Link href="/quick-check" className="klaro-primary">Open Quick Check</Link>
            </div>
          )}
        </div>
      </div>
    </WorkspaceShell>
  );
}
