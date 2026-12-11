"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import checkingOwl from "../../../public/Group 17.png";
import styles from "./feature-showcase.module.css";

const investigationSteps = [
  {
    step: "01",
    label: "The Hook",
    app: "Facebook Marketplace",
    initials: "f",
    color: "facebook",
    quote: "Still available! Many are asking, send a ₱500 deposit to reserve.",
    note: "Urgency + deposit before meeting is the #1 marketplace red flag.",
    number: "09•••••0001",
  },
  {
    step: "02",
    label: "The Switch",
    app: "Instagram DM",
    initials: "◎",
    color: "instagram",
    quote: "Pay the registration fee to this GCash so we can process your slot.",
    note: "The exact same number often reappears under a different name or app.",
    number: "09•••••0001",
  },
  {
    step: "03",
    label: "The Klaro Check",
    app: "Klaro Quick Check",
    initials: "✓",
    color: "klaro",
    quote: "09•••••0001 matched 2 reviewed community reports across apps.",
    note: "One quick check before sending stops the transfer in seconds.",
    number: "09•••••0001",
  },
] as const;

const kwagoPrompts = [
  {
    tag: "Deposit trap",
    message: "“The seller wants a deposit before sharing where to meet.”",
    verdict: "High risk · Advance-fee pattern",
    explanation: "Legitimate local meetups don’t require a downpayment just to share a pickup pin.",
  },
  {
    tag: "Recruiter fee",
    message: "“They offered a remote job but asked for ₱350 for an ID.”",
    verdict: "High risk · Fake job fee",
    explanation: "Real employers never ask applicants to pay for onboarding or IDs via e-wallet.",
  },
  {
    tag: "Urgent transfer",
    message: "“A new account messaged me claiming to be a friend in an emergency.”",
    verdict: "Verify first · Account impersonation",
    explanation: "Call your friend’s known number directly before sending any money.",
  },
] as const;

const receiptSamples = [
  {
    id: "flagged",
    number: "0917 ••• 0001",
    status: "flagged",
    stamp: "FLAGGED · 2 REPORTS",
    title: "Exact match in reviewed reports",
    detail: "This GCash number was reported in Marketplace & Instagram scams. Pause before sending.",
  },
  {
    id: "unverified",
    number: "0918 ••• 4490",
    status: "clear",
    stamp: "UNVERIFIED · 0 REPORTS",
    title: "No reviewed reports found",
    detail: "No matches yet—still confirm the recipient’s identity independently.",
  },
] as const;

const questions = [
  ["Does a match confirm who owns the number?", "A match links the payment number to a reviewed report. Verify the recipient independently before sending money."],
  ["What if Quick Check finds no report?", "The payment request remains unverified. Quick Check searches reviewed reports for an exact recipient mobile number match."],
  ["Can I use Klaro without an account?", "Guest Quick Check is available without an account. Sign in to submit a report or view My Reports."],
  ["How do social apps connect to Klaro?", "The MVP accepts text and screenshots you share manually. The partner checkout is a simulated integration."],
] as const;

export default function FeatureShowcase() {
  const [activeStep, setActiveStep] = useState(0);
  const [activePrompt, setActivePrompt] = useState(0);
  const [activeReceipt, setActiveReceipt] = useState(0);

  const currentStep = investigationSteps[activeStep];
  const currentPrompt = kwagoPrompts[activePrompt];
  const currentReceipt = receiptSamples[activeReceipt];

  return (
    <>
      {/* 1. Interactive Investigation Rail */}
      <section id="klaro-tools" className={styles.railSection} aria-labelledby="rail-heading">
        <div className={styles.inner}>
          <div className={styles.railHeader} data-reveal>
            <p className={styles.kicker}>How a scam travels</p>
            <h2 id="rail-heading">Follow the number across apps.</h2>
          </div>

          <div className={styles.railGrid} data-reveal>
            <div className={styles.stepList} role="tablist" aria-label="Scam investigation stages">
              {investigationSteps.map((item, idx) => (
                <button
                  key={item.step}
                  type="button"
                  role="tab"
                  aria-selected={activeStep === idx}
                  className={styles.stepBtn}
                  onClick={() => setActiveStep(idx)}
                >
                  <span className={styles.stepNum}>{item.step}</span>
                  <div>
                    <strong>{item.label}</strong>
                    <span>{item.app}</span>
                  </div>
                </button>
              ))}
            </div>

            <div className={styles.dossier} role="tabpanel" aria-live="polite">
              <div className={styles.dossierTop}>
                <span className={styles[currentStep.color]} aria-hidden="true">{currentStep.initials}</span>
                <strong>{currentStep.app}</strong>
                <code>{currentStep.number}</code>
              </div>
              <blockquote className={styles.dossierQuote}>{currentStep.quote}</blockquote>
              <p className={styles.dossierNote}>{currentStep.note}</p>
              <div className={styles.dossierFoot}>
                <Link className={styles.lightAction} href="/quick-check">
                  Run Quick Check <span aria-hidden="true">↗</span>
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Interactive Kwago Red-Flag Scanner */}
      <section className={styles.scannerSection} aria-labelledby="scanner-heading">
        <div className={`${styles.inner} ${styles.scannerGrid}`}>
          <div className={styles.scannerLeft} data-reveal>
            <p className={styles.kicker}>Kwago Chat</p>
            <h2 id="scanner-heading">Test a suspicious message.</h2>
            <p className={styles.mutedCopy}>
              Pick a real-world scenario below to see how Kwago breaks down the warning signs—or paste your own in chat.
            </p>
            <div className={styles.promptPills} role="group" aria-label="Sample suspicious messages">
              {kwagoPrompts.map((item, idx) => (
                <button
                  key={item.tag}
                  type="button"
                  aria-pressed={activePrompt === idx}
                  onClick={() => setActivePrompt(idx)}
                >
                  {item.tag}
                </button>
              ))}
            </div>
            <Link className="klaro-primary" href="/chat">
              Open Kwago Chat <span aria-hidden="true">↗</span>
            </Link>
          </div>

          <div className={styles.scannerStage} data-reveal aria-live="polite">
            <div className={styles.bubbleUser}>{currentPrompt.message}</div>
            <div className={styles.kwagoReply}>
              <Image src={checkingOwl} alt="" sizes="(max-width: 700px) 110px, 140px" />
              <div className={styles.verdictCard}>
                <span className={styles.verdictBadge}>{currentPrompt.verdict}</span>
                <p>{currentPrompt.explanation}</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 3. GCash Receipt Simulator */}
      <section id="quick-check" className={styles.receiptSection} aria-labelledby="receipt-heading">
        <div className={`${styles.inner} ${styles.receiptGrid}`}>
          <div className={styles.receiptMock} data-reveal>
            <div className={styles.receiptSwitch} role="group" aria-label="Toggle sample GCash number">
              {receiptSamples.map((item, idx) => (
                <button
                  key={item.id}
                  type="button"
                  aria-pressed={activeReceipt === idx}
                  onClick={() => setActiveReceipt(idx)}
                >
                  {item.number}
                </button>
              ))}
            </div>

            <div className={styles.receiptPaper} data-status={currentReceipt.status} aria-live="polite">
              <div className={styles.receiptHead}>
                <span>GCash Recipient</span>
                <code>{currentReceipt.number}</code>
              </div>
              <div className={styles.receiptStamp}>{currentReceipt.stamp}</div>
              <h3>{currentReceipt.title}</h3>
              <p>{currentReceipt.detail}</p>
            </div>
          </div>

          <div data-reveal>
            <p className={styles.kicker}>Quick Check</p>
            <h2 id="receipt-heading">Know before you tap send.</h2>
            <p className={styles.mutedCopy}>
              Enter a Philippine mobile number used to receive payments. You can check reviewed community reports as a guest.
            </p>
            <Link className="klaro-primary" href="/quick-check">
              Try Quick Check <span aria-hidden="true">↗</span>
            </Link>
          </div>
        </div>
      </section>

      {/* 4. Minimal Editorial FAQ */}
      <section id="questions" className={`${styles.inner} ${styles.faqSection}`} aria-labelledby="faq-heading">
        <div data-reveal>
          <p className={styles.kicker}>FAQ</p>
          <h2 id="faq-heading">Questions about Klaro</h2>
          <Link href="/my-reports" className={styles.faqLink}>Go to My Reports <span aria-hidden="true">↗</span></Link>
        </div>
        <div className={styles.faqList} data-reveal>
          {questions.map(([question, answer], index) => (
            <details key={question}>
              <summary>
                <span className={styles.faqNum} aria-hidden="true">{String(index + 1).padStart(2, "0")}</span>
                <span>{question}</span>
              </summary>
              <p>{answer}</p>
            </details>
          ))}
        </div>
      </section>
    </>
  );
}
