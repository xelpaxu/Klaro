import { ClerkProvider, SignIn } from "@clerk/nextjs";
import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";
import KlaroBrand from "@/components/klaro-brand";
import ThemeToggle from "@/components/theme-toggle";
import mascot from "../../../../public/mascot2.png";
import styles from "./sign-in.module.css";

export default function SignInPage() {
  const configured = Boolean(process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY && process.env.CLERK_SECRET_KEY);

  return (
    <div className={`klaro-surface ${styles.page}`}>
      <header className={styles.navbar}>
        <KlaroBrand />
        <nav className={styles.navActions} aria-label="Sign-in navigation">
          <Link href="/">Back to home</Link>
          <ThemeToggle />
        </nav>
      </header>

      <main className={styles.layout}>
        <div className={styles.intro}>
          <Image className={styles.mascot} src={mascot} alt="" sizes="(max-width: 700px) 88px, 200px" />
          <h1>Welcome to Klaro</h1>
          <p>Chat with Kwago, check payment requests, and follow your scam reports.</p>
        </div>

        <div className={styles.auth}>
          {configured ? (
            <>
              <Suspense fallback={<p role="status">Loading sign-in…</p>}>
                <ClerkProvider signInUrl="/sign-in" afterSignOutUrl="/">
                  <SignIn
                    routing="path"
                    path="/sign-in"
                    forceRedirectUrl="/chat"
                    signUpForceRedirectUrl="/chat"
                    appearance={{
                      variables: {
                        colorBackground: "var(--panel)",
                        colorForeground: "var(--ink)",
                        colorMutedForeground: "var(--muted)",
                        colorInput: "var(--panel)",
                        colorInputForeground: "var(--ink)",
                        colorPrimary: "var(--button)",
                        colorPrimaryForeground: "var(--button-text)",
                        fontFamily: "var(--font-hanken), sans-serif",
                        borderRadius: "0.75rem",
                      },
                    }}
                  />
                </ClerkProvider>
              </Suspense>
              <p className={styles.help}>Continue with Google or get a verification code by email.</p>
            </>
          ) : (
            <p role="status">Sign-in is temporarily unavailable.</p>
          )}
        </div>
      </main>
    </div>
  );
}
