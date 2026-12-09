import { ClerkProvider, SignIn } from "@clerk/nextjs";
import { Suspense } from "react";
import WorkspaceShell from "@/components/workspace-shell";

export default function SignInPage() {
  const configured = Boolean(process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY && process.env.CLERK_SECRET_KEY);
  return (
    <WorkspaceShell>
      <div className="workspace-grid">
        <div data-intro>
          <h1>Welcome to Klaro</h1>
          <p>Sign in to chat with Kwago, check a payment request, or manage your reports.</p>
        </div>
        {configured ? (
          <div className="klaro-clerk" data-intro>
            <Suspense fallback={<div className="klaro-panel">Loading sign-in…</div>}>
              <ClerkProvider signInUrl="/sign-in">
                <SignIn
                  routing="path"
                  path="/sign-in"
                  forceRedirectUrl="/chat"
                  appearance={{ variables: {
                    colorBackground: "var(--panel)",
                    colorForeground: "var(--ink)",
                    colorMutedForeground: "var(--muted)",
                    colorInput: "var(--panel)",
                    colorInputForeground: "var(--ink)",
                    colorPrimary: "var(--button)",
                    colorPrimaryForeground: "var(--button-text)",
                    fontFamily: "var(--font-hanken), sans-serif",
                  } }}
                />
              </ClerkProvider>
            </Suspense>
          </div>
        ) : (
          <div className="klaro-panel" data-intro>
            <h2 className="mb-2 text-xl">Sign-in is temporarily unavailable</h2>
          </div>
        )}
      </div>
    </WorkspaceShell>
  );
}
