begin;

alter table klaro_private.report_context
    add column incident_fields jsonb not null default '{}'::jsonb
    check (jsonb_typeof(incident_fields) = 'object');

create function public.klaro_submit_report_with_incident(
    report_owner text, submission uuid, fingerprint text, platform text, details text,
    payment_digest text, masked_number text, evidence_path text, evidence_type text, evidence_size integer,
    conversation_excerpt text, recipient_ciphertext text, incident_fields jsonb
)
returns table (reference text, status text, payload_matches boolean)
language plpgsql security definer set search_path = ''
as $$
declare
    saved record;
begin
    select * into strict saved from public.klaro_submit_report_with_context(
        report_owner, submission, fingerprint, platform, details, payment_digest, masked_number,
        evidence_path, evidence_type, evidence_size, conversation_excerpt, recipient_ciphertext
    );

    if saved.payload_matches and incident_fields <> '{}'::jsonb then
        insert into klaro_private.report_context (report_id, conversation_excerpt, incident_fields)
        select r.id, '', incident_fields from klaro_private.reports r
        where r.owner_id = report_owner and r.submission_id = submission
        on conflict (report_id) do update set incident_fields = excluded.incident_fields;
    end if;
    return query select saved.reference, saved.status, saved.payload_matches;
end;
$$;

create function public.klaro_moderation_case_incident(target uuid)
returns table (conversation_excerpt text, recipient_ciphertext text, incident_fields jsonb)
language sql stable security definer set search_path = ''
as $$
    select c.conversation_excerpt, c.recipient_ciphertext, c.incident_fields
    from klaro_private.report_context c where c.report_id = target;
$$;

revoke all on function public.klaro_submit_report_with_incident(text, uuid, text, text, text, text, text, text, text, integer, text, text, jsonb),
    public.klaro_moderation_case_incident(uuid) from public, anon, authenticated;
grant execute on function public.klaro_submit_report_with_incident(text, uuid, text, text, text, text, text, text, text, integer, text, text, jsonb),
    public.klaro_moderation_case_incident(uuid) to service_role;

commit;
