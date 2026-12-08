begin;

alter table klaro_private.reports add column submission_id uuid;
alter table klaro_private.reports add column submission_digest text;
alter table klaro_private.reports add unique (owner_id, submission_id);
create index on klaro_private.reports (owner_id, created_at desc, id desc);

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('klaro-report-evidence', 'klaro-report-evidence', false, 3145728,
        array['image/png', 'image/jpeg', 'image/webp']);

create table klaro_private.report_evidence (
    report_id uuid primary key references klaro_private.reports(id) on delete cascade,
    object_path text not null unique,
    content_type text not null,
    size_bytes integer not null check (size_bytes between 1 and 3145728)
);
alter table klaro_private.report_evidence enable row level security;

create function public.klaro_my_reports(report_owner text, before_id uuid default null)
returns table (id uuid, reference text, platform text, status text, submitted_at timestamptz)
language sql stable security definer set search_path = ''
as $$
    select r.id, r.reference_number, r.source_platform, r.status, r.created_at
    from klaro_private.reports as r
    where r.owner_id = report_owner and (
        before_id is null or (r.created_at, r.id) < (
            select cursor_report.created_at, cursor_report.id
            from klaro_private.reports as cursor_report
            where cursor_report.id = before_id and cursor_report.owner_id = report_owner
        )
    )
    order by r.created_at desc, r.id desc
    limit 21;
$$;

create function public.klaro_submit_report(
    report_owner text, submission uuid, fingerprint text, platform text, details text,
    payment_digest text, masked_number text, evidence_path text, evidence_type text, evidence_size integer
)
returns table (reference text, status text, payload_matches boolean)
language plpgsql security definer set search_path = ''
as $$
declare
    new_id uuid := gen_random_uuid();
    saved klaro_private.reports%rowtype;
begin
    insert into klaro_private.reports
        (id, owner_id, submission_id, submission_digest, reference_number, source_platform, incident_details)
    values (new_id, report_owner, submission, fingerprint, 'KL-' || new_id::text, platform, details)
    on conflict (owner_id, submission_id) do nothing
    returning * into saved;

    if found then
        if payment_digest is not null then
            insert into klaro_private.report_payment_identifiers (report_id, digest, masked_display)
            values (saved.id, payment_digest, masked_number);
        end if;
        if evidence_path is not null then
            insert into klaro_private.report_evidence (report_id, object_path, content_type, size_bytes)
            values (saved.id, evidence_path, evidence_type, evidence_size);
        end if;
    else
        select r.* into strict saved from klaro_private.reports as r
        where r.owner_id = report_owner and r.submission_id = submission;
    end if;

    return query select saved.reference_number, saved.status, saved.submission_digest = fingerprint;
end;
$$;

revoke all on function public.klaro_my_reports(text, uuid) from public, anon, authenticated;
revoke all on function public.klaro_submit_report(text, uuid, text, text, text, text, text, text, text, integer)
    from public, anon, authenticated;
grant execute on function public.klaro_my_reports(text, uuid) to service_role;
grant execute on function public.klaro_submit_report(text, uuid, text, text, text, text, text, text, text, integer)
    to service_role;

commit;
