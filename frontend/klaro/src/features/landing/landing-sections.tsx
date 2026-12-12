"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import {
  Briefcase,
  Camera,
  FileCheck2,
  FileText,
  MessageSquare,
  ScanSearch,
  ShieldAlert,
  ShieldCheck,
  Store,
} from "@/components/icons";
import styles from "./landing-sections.module.css";

const sampleFixture = {
  offer: {
    title: "Instagram job offer",
    detail: "₱1,500 processing fee",
    paymentNumber: "09•• ••• 1234",
  },
  report: {
    pendingTitle: "Reviewed reports",
    title: "Reviewed Marketplace report",
    detail: "Reservation fee incident",
    paymentNumber: "09•• ••• 1234",
  },
} as const;


export function LandingSections() {
  const [sampleChecked, setSampleChecked] = useState(false);
  const [resultTab, setResultTab] = useState<"match" | "none">("match");

  return (
    <>
      <section id="see-klaro-in-action" className={styles.section} aria-labelledby="action-heading">
        <div>
          <div className={styles.actionGrid}>
            <div className={styles.actionCopy}>
              <span className={styles.eyebrow}>See Klaro in action</span>
              <h2 id="action-heading" className={styles.heading}>
                Different accounts. Same payment details.
              </h2>
              <p className={styles.lead}>
                An offer can look new even when its financial details appeared in an earlier scam report.
              </p>
              <button
                type="button"
                className={styles.sampleButton}
                onClick={() => setSampleChecked((checked) => !checked)}
                aria-pressed={sampleChecked}
              >
                {sampleChecked ? "Replay sample" : "Run sample check"}
              </button>
            </div>

            <div className={`${styles.board} ${sampleChecked ? styles.boardChecked : ""}`}>
              <span className={styles.boardLabel}>
                <ScanSearch width={18} height={18} />
                Sample check
              </span>
              <Image
                src="/mascot2.png"
                alt=""
                width={110}
                height={75}
                className={styles.boardArt}
                aria-hidden="true"
              />

              <div className={styles.slipsGrid}>
                <article className={styles.slip}>
                  <span className={styles.slipIcon}>
                    <Briefcase width={22} height={22} />
                  </span>
                  <h3 className={styles.slipTitle}>{sampleFixture.offer.title}</h3>
                  <p className={styles.slipDetail}>{sampleFixture.offer.detail}</p>
                  <div className={styles.slipPayment}>
                    <span className={styles.paymentLabel}>GCash</span>
                    <span className={`${styles.maskedNumber} ${sampleChecked ? styles.maskedMatched : ""}`}>
                      {sampleFixture.offer.paymentNumber}
                    </span>
                  </div>
                </article>

                <div className={styles.connector} aria-hidden="true">
                  <span className={`${styles.connectorLine} ${sampleChecked ? styles.connectorActive : ""}`} />
                </div>

                <article
                  className={`${styles.slip} ${sampleChecked ? styles.slipReveal : styles.slipPending}`}
                  aria-live="polite"
                >
                  <span className={styles.slipIcon}>
                    <FileText width={22} height={22} />
                  </span>
                  <h3 className={styles.slipTitle}>
                    {sampleChecked ? sampleFixture.report.title : sampleFixture.report.pendingTitle}
                  </h3>
                  <p className={styles.slipDetail}>
                    {sampleChecked ? sampleFixture.report.detail : "Ready to cross-check against community reports."}
                  </p>
                  <div className={styles.slipPayment}>
                    <span className={styles.paymentLabel}>GCash</span>
                    <span className={`${styles.maskedNumber} ${sampleChecked ? styles.maskedMatched : ""}`}>
                      {sampleChecked ? sampleFixture.report.paymentNumber : "•••• •••• ••••"}
                    </span>
                  </div>
                </article>
              </div>

              {sampleChecked && (
                <div className={styles.sampleResult} role="status" aria-live="polite">
                  <ShieldAlert width={22} height={22} />
                  <div>
                    <p className={styles.resultTitle}>Reviewed report match</p>
                    <p className={styles.resultCopy}>Verify the payment request before proceeding.</p>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      <section id="klaro-tools" className={`${styles.section} ${styles.sectionDivided}`} aria-labelledby="how-heading">
        <div>
          <div className={styles.sectionHead}>
            <span className={styles.eyebrow}>How Klaro works</span>
            <h2 id="how-heading" className={styles.heading}>From suspicious message to next step.</h2>
          </div>

          <div className={styles.howGrid}>
            <ol className={styles.steps}>
              <li className={styles.step}>
                <span className={styles.stepIcon}>
                  <MessageSquare width={22} height={22} />
                </span>
                <div>
                  <h3 className={styles.stepTitle}>Share what you received.</h3>
                  <p className={styles.stepText}>Paste a message, enter a recipient mobile number, or attach a screenshot.</p>
                </div>
              </li>
              <li className={styles.step}>
                <span className={styles.stepIcon}>
                  <ScanSearch width={22} height={22} />
                </span>
                <div>
                  <h3 className={styles.stepTitle}>Review the findings.</h3>
                  <p className={styles.stepText}>See warning signs in the conversation and any reviewed report matches.</p>
                </div>
              </li>
              <li className={styles.step}>
                <span className={styles.stepIcon}>
                  <FileCheck2 width={22} height={22} />
                </span>
                <div>
                  <h3 className={styles.stepTitle}>Report what happened.</h3>
                  <p className={styles.stepText}>Review and confirm your report before submitting it for moderation.</p>
                </div>
              </li>
            </ol>

            <div className={styles.previewPanel}>
              <p className={styles.previewTitle}>What the result means</p>
              <div className={styles.tabRow} role="tablist" aria-label="Example check results">
                <button
                  type="button"
                  role="tab"
                  id="tab-match"
                  aria-controls="result-panel"
                  aria-selected={resultTab === "match"}
                  className={`${styles.tabBtn} ${resultTab === "match" ? styles.tabBtnActive : ""}`}
                  onClick={() => setResultTab("match")}
                  onKeyDown={(event) => {
                    if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
                      event.preventDefault();
                      setResultTab("none");
                    }
                  }}
                >
                  Reviewed match
                </button>
                <button
                  type="button"
                  role="tab"
                  id="tab-none"
                  aria-controls="result-panel"
                  aria-selected={resultTab === "none"}
                  className={`${styles.tabBtn} ${resultTab === "none" ? styles.tabBtnActive : ""}`}
                  onClick={() => setResultTab("none")}
                  onKeyDown={(event) => {
                    if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
                      event.preventDefault();
                      setResultTab("match");
                    }
                  }}
                >
                  No reviewed match
                </button>
              </div>

              {resultTab === "match" ? (
                <div
                  id="result-panel"
                  className={`${styles.resultCard} ${styles.resultMatch}`}
                  role="tabpanel"
                  aria-labelledby="tab-match"
                >
                  <span className={styles.resultIcon}>
                    <ShieldAlert width={22} height={22} />
                  </span>
                  <div className={styles.resultBody}>
                    <span className={styles.resultDetail}>
                      GCash <span className={styles.maskedNumber}>09•• ••• 1234</span>
                    </span>
                    <h3 className={styles.resultCardTitle}>Previously reported on Facebook Marketplace</h3>
                    <p className={styles.resultCardText}>
                      The same payment detail appeared in a reviewed scam report, so verify the request before sending money.
                    </p>
                  </div>
                </div>
              ) : (
                <div
                  id="result-panel"
                  className={`${styles.resultCard} ${styles.resultNeutral}`}
                  role="tabpanel"
                  aria-labelledby="tab-none"
                >
                  <span className={styles.resultIcon}>
                    <ShieldCheck width={22} height={22} />
                  </span>
                  <div className={styles.resultBody}>
                    <span className={styles.resultDetail}>
                      GCash <span className={styles.maskedNumber}>09•• ••• 1234</span>
                    </span>
                    <h3 className={styles.resultCardTitle}>No reviewed match</h3>
                    <p className={styles.resultCardText}>
                      No reviewed report matched this detail. The payment request remains unverified.
                    </p>
                  </div>
                </div>
              )}

              <p className={styles.moderatorNote}>
                <ShieldCheck width={18} height={18} />
                Moderators review community reports before they appear in checks.
              </p>
            </div>
          </div>
        </div>
      </section>

      <section
        id="for-marketplaces"
        className={`${styles.section} ${styles.sectionDivided} ${styles.sectionLast}`}
        aria-labelledby="marketplaces-heading"
      >
        <div>
          <div className={styles.marketplaceGrid}>
            <div>
              <span className={styles.eyebrow}>For marketplaces</span>
              <h2 id="marketplaces-heading" className={styles.heading}>Bring Klaro to checkout.</h2>
              <p className={styles.lead}>
                Small marketplaces and businesses can show a Klaro result beside payment instructions, before a buyer sends money.
              </p>
              <Link className={styles.marketplaceLink} href="/marketplace-demo">
                Open demo marketplace <span aria-hidden="true">↗</span>
              </Link>
            </div>

            <div className={styles.checkoutPanel}>
              <div className={styles.checkoutTop}>
                <span className={styles.checkoutLabel}>
                  <Store width={18} height={18} />
                  Demo checkout
                </span>
                <span className={styles.checkoutSecure}>Partner preview</span>
              </div>

              <div className={styles.checkoutItem}>
                <span className={styles.itemThumb}>
                  <Camera width={26} height={26} />
                </span>
                <div className={styles.itemCopy}>
                  <p className={styles.itemName}>Secondhand mirrorless camera</p>
                  <p className={styles.itemMeta}>Used · Demo Audio Store</p>
                </div>
                <strong className={styles.itemPrice}>₱18,500</strong>
              </div>

              <div className={styles.paymentRow}>
                <div className={styles.paymentCopy}>
                  <span className={styles.paymentLabel}>GCash payment</span>
                  <span className={styles.paymentNumber}>09•• ••• 1234</span>
                </div>
                <Link href="/marketplace-demo" className={styles.checkButton}>
                  <ShieldCheck width={18} height={18} />
                  Open demo checkout
                </Link>
              </div>

              <div className={styles.checkoutWarning}>
                <ShieldAlert width={18} height={18} />
                <p><strong>Reviewed report match.</strong> Verify this payment request before proceeding.</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section aria-labelledby="final-cta-heading">
        <div className={styles.ctaInner}>
          <h2 id="final-cta-heading" className={styles.ctaHeading}>
            Before you send money, check with Klaro.
          </h2>
          <Link href="/chat" className={styles.ctaButton}>Check a message</Link>
        </div>
      </section>

    </>
  );
}
