begin;

create table klaro_private.report_scam_signals (
    report_id uuid primary key references klaro_private.reports(id) on delete cascade,
    digests text[] not null,
    patterns text[] not null
);
alter table klaro_private.report_scam_signals enable row level security;
create index on klaro_private.report_scam_signals using gin (digests);
create index on klaro_private.report_scam_signals using gin (patterns);

create function public.klaro_submit_report_with_signals(
    report_owner text, submission uuid, fingerprint text, platform text, details text,
    payment_digest text, masked_number text, evidence_path text, evidence_type text, evidence_size integer,
    conversation_excerpt text, recipient_ciphertext text, incident_fields jsonb,
    signal_digests text[], signal_patterns text[]
)
returns table (reference text, status text, payload_matches boolean)
language plpgsql security definer set search_path = ''
as $$
declare saved record;
begin
    select * into strict saved from public.klaro_submit_report_with_incident(
        report_owner, submission, fingerprint, platform, details, payment_digest, masked_number,
        evidence_path, evidence_type, evidence_size, conversation_excerpt, recipient_ciphertext, incident_fields
    );
    if saved.payload_matches and (cardinality(signal_digests) > 0 or cardinality(signal_patterns) > 0) then
        insert into klaro_private.report_scam_signals (report_id, digests, patterns)
        select r.id, signal_digests, signal_patterns from klaro_private.reports r
        where r.owner_id = report_owner and r.submission_id = submission
        on conflict (report_id) do nothing;
    end if;
    return query select saved.reference, saved.status, saved.payload_matches;
end;
$$;

create function public.klaro_check_scam_report(identifier_digest text, query_patterns text[])
returns table (source_platform text, summary text, patterns text[])
language sql stable security definer set search_path = ''
as $$
    select r.source_platform, r.sanitized_summary,
           case when identifier_digest is not null then s.patterns
                else array(select p from unnest(s.patterns) p where p = any(query_patterns)) end
    from klaro_private.report_scam_signals s
    join klaro_private.reports r on r.id = s.report_id
    where r.status = 'approved'
      and ((identifier_digest is not null and s.digests @> array[identifier_digest])
           or (identifier_digest is null and s.patterns && query_patterns))
    order by (select count(*) from unnest(s.patterns) p where p = any(query_patterns)) desc, r.approved_at desc, r.id
    limit 1;
$$;

revoke all on function public.klaro_submit_report_with_signals(text, uuid, text, text, text, text, text, text, text, integer, text, text, jsonb, text[], text[]),
    public.klaro_check_scam_report(text, text[]) from public, anon, authenticated;
grant execute on function public.klaro_submit_report_with_signals(text, uuid, text, text, text, text, text, text, text, integer, text, text, jsonb, text[], text[]),
    public.klaro_check_scam_report(text, text[]) to service_role;

commit;
