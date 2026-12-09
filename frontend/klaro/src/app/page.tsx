import type { Metadata } from "next";
import HeroComposer from "@/features/landing/hero-composer";
import { LandingSections } from "@/features/landing/landing-sections";
import SectionMotion from "@/components/section-motion";
import SiteFooter from "@/features/landing/site-footer";
import TeamSection from "@/features/landing/team-section";
import SiteHeader from "@/features/landing/site-header";
import styles from "@/features/landing/landing.module.css";

export const metadata: Metadata = {
  title: "Klaro | Make sense of suspicious messages and payments",
  description: "Klaro helps you assess suspicious messages and payment requests, check reviewed scam reports, and share what happened.",
};

export default function KlaroLandingPage() {
  return (
    <SectionMotion className={`${styles.site} klaro-surface`}>
      <SiteHeader />

      <main id="main" className={styles.main}>
        <section className={styles.hero} aria-labelledby="landing-title">
          <h1 id="landing-title" className={styles.heroTitle} aria-label="Klaro. Check suspicious requests before you act.">
            <span className={styles.heroWord} aria-hidden="true">
              {"KLARO".split("").map((letter) => <span key={letter} data-wordmark>{letter}</span>)}
            </span>
          </h1>
          <p className={styles.lede} data-intro>
            Klaro helps you make sense of suspicious messages, offers, and payment requests before you decide what to do next.
          </p>
          <HeroComposer />
        </section>

        <LandingSections />
        <TeamSection />
      </main>
      <SiteFooter />
    </SectionMotion>
  );
}
