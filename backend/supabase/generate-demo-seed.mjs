import { createHmac } from "node:crypto";

const secret = process.env.PAYMENT_LOOKUP_HMAC_SECRET;
if (!secret) {
  throw new Error("Set PAYMENT_LOOKUP_HMAC_SECRET before generating the seed SQL.");
}

const approved = createHmac("sha256", secret).update("+639000000001").digest("hex");
const pending = createHmac("sha256", secret).update("+639000000002").digest("hex");
const maya = createHmac("sha256", secret).update("+639000000004").digest("hex");

const scamReports = [
  {
    reference: "DEMO-JOB-EMAIL",
    platform: "Email",
    status: "approved",
    summary: "Fictional demo report: a recruiter impersonated an employer and asked applicants to pay a registration fee before an interview.",
    identifiers: [["email", "recruiter@klaro-demo.example"]],
    patterns: ["Advance fee", "Impersonation"],
  },
  {
    reference: "DEMO-INSTAGRAM-RECEIPT",
    platform: "Instagram",
    status: "approved",
    summary: "Fictional demo report: a buyer moved a sale outside the platform and sent a fake payment receipt to get the seller to ship an item.",
    identifiers: [["username", JSON.stringify(["instagram", "klaro_demo_buyer_8427"])]],
    patterns: ["Moved off-platform", "Fake payment receipt"],
  },
  {
    reference: "DEMO-PHISHING-WEBSITE",
    platform: "SMS",
    status: "approved",
    summary: "Fictional demo report: a delivery text linked to a fake login page that asked for a password and a verification code.",
    identifiers: [["website", "parcel.klaro-demo.example"]],
    patterns: ["Credential phishing"],
  },
  {
    reference: "DEMO-PENDING-EMAIL",
    platform: "Email",
    status: "pending",
    summary: null,
    identifiers: [["email", "pending@klaro-demo.example"]],
    patterns: [],
  },
];

function sqlString(value) {
  return value === null ? "null" : "'" + value.replaceAll("'", "''") + "'";
}

function sqlArray(values) {
  return "array[" + values.map(sqlString).join(", ") + "]::text[]";
}

const reportRows = scamReports.map(({ reference, platform, status, summary }) => {
  const approvedAt = status === "approved" ? "now()" : "null";
  return `    (${sqlString(reference)}, ${sqlString(platform)}, ${sqlString(status)}, ${approvedAt}, ${sqlString(summary)})`;
});

const signalRows = scamReports.map(({ reference, identifiers, patterns }) => {
  // Match scamIdentifierDigest in src/lib/scam-lookup.ts using canonical fixture keys.
  const digests = identifiers.map(([kind, key]) =>
    createHmac("sha256", secret)
      .update(JSON.stringify(["klaro-scam-identifier-v1", kind, key]))
      .digest("hex"),
  );
  return `    (${sqlString(reference)}, ${sqlArray(digests)}, ${sqlArray(patterns)})`;
});

console.log(`begin;
insert into klaro_private.reports
    (reference_number, source_platform, status, approved_at, sanitized_summary)
values
    ('DEMO-APPROVED', 'Facebook Marketplace', 'approved', now(), 'Synthetic demo report about a requested reservation fee.'),
    ('DEMO-PENDING', 'Instagram', 'pending', null, null),
    ('DEMO-PAYMENT-MAYA', 'Instagram', 'approved', now(), 'Fictional demo report: an Instagram seller requested a deposit through Maya and stopped replying after the transfer.'),
${reportRows.join(",\n")}
on conflict (reference_number) do nothing;

insert into klaro_private.report_payment_identifiers (report_id, digest, masked_display)
select report.id, fixture.digest, fixture.masked_display
from (values
    ('DEMO-APPROVED', '${approved}', '09•••••0001'),
    ('DEMO-PENDING', '${pending}', '09•••••0002'),
    ('DEMO-PAYMENT-MAYA', '${maya}', '09•••••0004')
) as fixture(reference_number, digest, masked_display)
join klaro_private.reports as report using (reference_number)
on conflict (digest, report_id) do nothing;

insert into klaro_private.report_context (report_id, conversation_excerpt, incident_fields)
select id, '', '{"paymentMethod":"Maya"}'::jsonb
from klaro_private.reports
where reference_number = 'DEMO-PAYMENT-MAYA'
on conflict (report_id) do nothing;

insert into klaro_private.report_scam_signals (report_id, digests, patterns)
select report.id, fixture.digests, fixture.patterns
from (values
${signalRows.join(",\n")}
) as fixture(reference_number, digests, patterns)
join klaro_private.reports as report using (reference_number)
on conflict (report_id) do nothing;
commit;`);
