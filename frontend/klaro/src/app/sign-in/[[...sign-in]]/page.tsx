import { ClerkFailed, ClerkLoaded, ClerkLoading, ClerkProvider, SignIn } from "@clerk/nextjs";
import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";
import KlaroBrand from "@/components/klaro-brand";
import ThemeToggle from "@/components/theme-toggle";
import mascot from "../../../../public/mascot2.png";
import styles from "./sign-in.module.css";

export default function SignInPage() {
  const configured = Boolean(process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY && process.env.CLERK_SECRET_KEY);
  const loading = <p role="status">Loading sign-in…</p>;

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
        <section className={styles.signIn} aria-label="Sign in to Klaro">
          <Image className={styles.owl} src={mascot} alt="" sizes="230px" />
          <div className={styles.auth}>
            {configured ? (
              <Suspense fallback={loading}>
                <ClerkProvider signInUrl="/sign-in" afterSignOutUrl="/" localization={{
                  signIn: {
                    start: {
                      title: "Sign in to Klaro",
                      titleCombined: "Sign in to Klaro",
                      subtitle: "Open Kwago Chat and manage your reports.",
                      subtitleCombined: "Open Kwago Chat and manage your reports.",
                    },
                  },
                }}>
                  <ClerkLoading>{loading}</ClerkLoading>
                  <ClerkLoaded>
                    <SignIn
                      routing="path"
                      path="/sign-in"
                      forceRedirectUrl="/chat"
                      signUpForceRedirectUrl="/chat"
                      appearance={{
                        elements: {
                          rootBox: styles.clerkRoot,
                          cardBox: styles.clerkBox,
                          card: styles.clerkCard,
                          footer: styles.clerkFooter,
                          headerTitle: styles.cardTitle,
                          headerSubtitle: styles.cardSubtitle,
                          socialButtons: styles.socialRow,
                          socialButtonsBlockButton: styles.socialButton,
                        },
                        variables: {
                          colorBackground: "var(--panel)",
                          colorForeground: "var(--ink)",
                          colorMutedForeground: "var(--muted)",
                          colorInput: "var(--panel)",
                          colorInputForeground: "var(--ink)",
                          colorPrimary: "var(--button)",
                          colorPrimaryForeground: "var(--button-text)",
                          fontFamily: "var(--font-hanken), sans-serif",
                          borderRadius: "0.4rem",
                        },
                      }}
                    />
                  </ClerkLoaded>
                  <ClerkFailed>
                    <form className={styles.authError} action="/sign-in" method="get">
                      <p role="alert">Sign-in couldn’t load. Reload the page to try again.</p>
                      <button className="klaro-secondary" type="submit">Reload sign-in</button>
                    </form>
                  </ClerkFailed>
                </ClerkProvider>
              </Suspense>
            ) : (
              <p role="status">Sign-in is temporarily unavailable.</p>
            )}
          </div>
          <Image className={`${styles.owl} ${styles.leftWing}`} src={mascot} alt="" sizes="230px" />
          <Image className={`${styles.owl} ${styles.rightWing}`} src={mascot} alt="" sizes="230px" />
        </section>
      </main>
    </div>
  );
}
