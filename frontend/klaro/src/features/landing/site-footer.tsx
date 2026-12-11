import Link from "next/link";
import KlaroBrand from "@/components/klaro-brand";
import styles from "./landing-sections.module.css";

export default function SiteFooter() {
  return (
    <footer className={styles.footer}>
      <div className={styles.footerInner}>
        <KlaroBrand />
        <nav className={styles.footerNav} aria-label="Footer navigation">
          <Link href="/#klaro-tools">How it works</Link>
          <Link href="/#for-marketplaces">For marketplaces</Link>
          <Link href="/#team">Team</Link>
          <Link href="/privacy">Privacy policy</Link>
          <Link href="/data-deletion">Data deletion</Link>
        </nav>
      </div>
    </footer>
  );
}
