import { createHmac } from "node:crypto";

const secret = process.env.PAYMENT_LOOKUP_HMAC_SECRET;
if (!secret) {
  throw new Error("Set PAYMENT_LOOKUP_HMAC_SECRET before generating the seed SQL.");
}

const approved = createHmac("sha256", secret).update("+639000000001").digest("hex");
const pending = createHmac("sha256", secret).update("+639000000002").digest("hex");

console.log(`begin;
insert into klaro_private.reports
    (reference_number, source_platform, status, approved_at, sanitized_summary)
values
    ('DEMO-APPROVED', 'Facebook Marketplace', 'approved', now(), 'Synthetic demo report about a requested reservation fee.'),
    ('DEMO-PENDING', 'Instagram', 'pending', null, null)
on conflict (reference_number) do nothing;

insert into klaro_private.report_payment_identifiers (report_id, digest, masked_display)
select report.id, fixture.digest, fixture.masked_display
from (values
    ('DEMO-APPROVED', '${approved}', '09•••••0001'),
    ('DEMO-PENDING', '${pending}', '09•••••0002')
) as fixture(reference_number, digest, masked_display)
join klaro_private.reports as report using (reference_number)
on conflict (digest, report_id) do nothing;
commit;`);
