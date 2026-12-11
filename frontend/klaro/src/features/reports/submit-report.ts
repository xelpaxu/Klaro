import { servicePausedMessage } from "@/lib/service-messages";

export const reportStatuses: Record<string, string> = {
  pending: "Pending review",
  approved: "Approved",
  rejected: "Rejected",
  paused: "Paused",
  needs_information: "More information needed",
};

export type ReportEntry = { id: string; reference: string; platform: string; status: string; submitted_at: string };

export async function listReports(signal?: AbortSignal, before?: string) {
  const url = before ? `/api/reports?before=${encodeURIComponent(before)}` : "/api/reports";
  const response = await fetch(url, { signal });
  if (!response.ok) {
    const result = await response.json().catch(() => null);
    throw new Error(result?.error === "service_paused" ? servicePausedMessage : "Klaro couldn’t load reports.");
  }
  return response.json() as Promise<{ reports: ReportEntry[]; next: string | null }>;
}

export async function submitReport(data: FormData, submissionId: string) {
  const evidence = data.get("evidence");
  if (evidence instanceof File && evidence.size > 3 * 1024 * 1024) {
    throw new Error("Choose a screenshot under 3 MB.");
  }
  data.set("submission", submissionId);
  const response = await fetch("/api/reports", { method: "POST", body: data }).catch(() => null);
  const result = await response?.json().catch(() => null);
  if (!response || !result) {
    throw new Error("Klaro couldn’t confirm the save. Retry this draft to check the same submission.");
  }
  if (!response.ok) {
    const errors: Record<string, string> = {
      invalid_evidence: "Choose a PNG, JPEG, or WebP screenshot under 3 MB.",
      invalid_request: "Check the platform and incident details. Use a valid Philippine mobile number if you enter one.",
      invalid_scam_identifier: "Check the reported email address, username, and website. For a username, use the account handle from the platform you entered.",
      unauthorized: "Your session ended. Sign in again before submitting.",
      submission_conflict: "This submission was already used. Check My Reports before filing again.",
      service_paused: servicePausedMessage,
    };
    throw new Error(errors[result.error] ?? "Klaro couldn’t save the report. Try again.");
  }
  return result as { reference: string; status: string };
}
