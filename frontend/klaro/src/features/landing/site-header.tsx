import Link from "next/link";
import KlaroBrand from "@/components/klaro-brand";
import ThemeToggle from "@/components/theme-toggle";
import styles from "./landing.module.css";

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
          <Link href="/sign-in">Log in</Link>
          <ThemeToggle />
        </div>
      </header>
    </>
  );
}
