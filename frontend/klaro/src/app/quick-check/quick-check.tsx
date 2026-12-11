"use client";

import { useState, type FormEvent } from "react";
import { servicePausedMessage } from "@/lib/service-messages";

type Result =
  | { status: "reviewed_report_match"; maskedPaymentNumber: string; report: { sourcePlatform: string; summary: string } }
  | { status: "no_reviewed_match"; maskedPaymentNumber: string }
  | { status: "invalid_request" | "rate_limited" | "check_unavailable" | "service_paused" };

export default function QuickCheck() {
  const [number, setNumber] = useState("");
  const [result, setResult] = useState<Result | null>(null);
  const [checking, setChecking] = useState(false);
  const invalid = result?.status === "invalid_request";

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setResult(null);
    setChecking(true);
    try {
      const response = await fetch("/api/checks/payment", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ paymentNumber: number }),
      });
      setResult(await response.json());
    } catch {
      setResult({ status: "check_unavailable" });
    } finally {
      setChecking(false);
    }
  }

  return (
    <div>
      <form onSubmit={submit}>
        <label htmlFor="payment-number" className="block font-semibold">
          Recipient mobile number
        </label>
        <div className="mt-2 flex flex-col gap-3 sm:flex-row">
          <input
            id="payment-number"
            type="tel"
            autoComplete="off"
            maxLength={64}
            required
            readOnly={checking}
            value={number}
            aria-invalid={invalid}
            aria-describedby={invalid ? "payment-hint payment-result" : "payment-hint"}
            onChange={(event) => {
              setNumber(event.target.value);
              setResult(null);
            }}
            className="klaro-field flex-1 aria-invalid:border-red-500"
          />
          <button
            type="submit"
            disabled={checking}
            className="klaro-primary"
          >
            Check number
          </button>
        </div>
        <p id="payment-hint" className="klaro-muted mt-2 text-sm">
          Use a Philippine mobile number starting with 09 or +63.
        </p>
      </form>
      <div id="payment-result" role="status" aria-atomic="true">
        {checking && <p className="klaro-muted mt-4">Checking number…</p>}
        {result?.status === "reviewed_report_match" && (
          <div className="klaro-result klaro-result-match">
            <p className="font-semibold">Reviewed report for {result.maskedPaymentNumber}</p>
            <p className="mt-1">The report may involve a different payment provider. Verify the payment request before proceeding.</p>
            <p className="mt-3 text-sm font-semibold">{result.report.sourcePlatform}</p>
            <p className="mt-1 text-sm">{result.report.summary}</p>
          </div>
        )}
        {result?.status === "no_reviewed_match" && (
          <div className="klaro-result">
            <p className="font-semibold">No reviewed report matched {result.maskedPaymentNumber}</p>
            <p className="mt-1">The payment request remains unverified.</p>
          </div>
        )}
        {invalid && <p className="klaro-invalid mt-4 font-medium">Enter a valid Philippine mobile number.</p>}
        {result?.status === "rate_limited" && (
          <p className="klaro-muted mt-4">Too many checks. Wait a moment and try again.</p>
        )}
        {result?.status === "check_unavailable" && (
          <p className="klaro-muted mt-4">Klaro couldn’t complete the check. Try again.</p>
        )}
        {result?.status === "service_paused" && <p className="klaro-muted mt-4">{servicePausedMessage}</p>}
      </div>
    </div>
  );
}
