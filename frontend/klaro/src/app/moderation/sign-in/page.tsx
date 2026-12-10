import type { Metadata } from "next";
import Link from "next/link";
import { ModeratorSignInForm } from "../moderator-auth-form";
import styles from "../moderation.module.css";

export const metadata: Metadata = { title: "Moderator sign-in | Klaro" };

export default function ModeratorSignInPage() {
  return (
    <div className={styles.workspace}>
      <header className={styles.topbar}><Link href="/">Klaro home</Link></header>
      <main className={styles.main}>
        <section className={`${styles.access} ${styles.signIn}`}>
          <h1>Moderator sign-in</h1>
          <ModeratorSignInForm />
        </section>
      </main>
    </div>
  );
}
