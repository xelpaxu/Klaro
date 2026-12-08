begin;

create schema klaro_private;

create table klaro_private.reports (
    id uuid primary key default gen_random_uuid(),
    owner_id text,
    reference_number text not null unique,
    source_platform text not null,
    incident_details text,
    status text not null default 'pending'
        check (status in ('pending', 'approved', 'rejected', 'needs_information', 'paused')),
    approved_at timestamptz,
    sanitized_summary text,
    created_at timestamptz not null default now(),
    check (status <> 'approved' or (approved_at is not null and sanitized_summary is not null))
);

create table klaro_private.report_payment_identifiers (
    report_id uuid not null references klaro_private.reports(id) on delete cascade,
    digest text not null check (digest ~ '^[0-9a-f]{64}$'),
    masked_display text not null,
    primary key (digest, report_id)
);

alter table klaro_private.reports enable row level security;
alter table klaro_private.report_payment_identifiers enable row level security;

create function public.klaro_check_payment(payment_digest text)
returns table (source_platform text, summary text)
language sql
stable
security definer
set search_path = ''
as $$
    select report.source_platform, report.sanitized_summary
    from klaro_private.report_payment_identifiers as identifier
    join klaro_private.reports as report on report.id = identifier.report_id
    where identifier.digest = payment_digest and report.status = 'approved'
    order by report.approved_at desc, report.id
    limit 1;
$$;

revoke all on function public.klaro_check_payment(text) from public, anon, authenticated;
grant execute on function public.klaro_check_payment(text) to service_role;

commit;
