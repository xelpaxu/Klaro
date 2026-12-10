import Link from "next/link";
import { auth } from "@clerk/nextjs/server";
import { Suspense } from "react";
import KlaroBrand from "@/components/klaro-brand";
import ThemeToggle from "@/components/theme-toggle";
import styles from "./landing.module.css";

async function AccountLink() {
  const configured = process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY && process.env.CLERK_SECRET_KEY;
  const signedIn = configured && (await auth()).userId;
  return (
    <Link href={signedIn ? "/chat" : "/sign-in"} className={styles.signInLink}>
      {signedIn ? "Open chat" : "Sign in"}
    </Link>
  );
}

export default function SiteHeader() {
  return (
    <>
      <a className={styles.skip} href="#main">Skip to content</a>
      <header id="top" className={`${styles.shell} ${styles.header}`}>
        <KlaroBrand />
        <nav aria-label="Main navigation">
          <Link href="/#klaro-tools">How it works</Link>
          <Link href="/#for-marketplaces">For marketplaces</Link>
          <Link href="/#team">Team</Link>
        </nav>
        <div className={styles.headerActions}>
          <Suspense fallback={<Link href="/sign-in" className={styles.signInLink}>Sign in</Link>}>
            <AccountLink />
          </Suspense>
          <ThemeToggle />
        </div>
      </header>
    </>
  );
}
