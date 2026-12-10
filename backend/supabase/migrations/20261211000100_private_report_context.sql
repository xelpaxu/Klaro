begin;

create table klaro_private.report_context (
    report_id uuid primary key references klaro_private.reports(id) on delete cascade,
    conversation_excerpt text not null check (length(conversation_excerpt) <= 6000),
    recipient_ciphertext text
);
alter table klaro_private.report_context enable row level security;

create function public.klaro_submit_report_with_context(
    report_owner text, submission uuid, fingerprint text, platform text, details text,
    payment_digest text, masked_number text, evidence_path text, evidence_type text, evidence_size integer,
    conversation_excerpt text, recipient_ciphertext text
)
returns table (reference text, status text, payload_matches boolean)
language plpgsql security definer set search_path = ''
as $$
declare
    saved record;
begin
    select * into strict saved from public.klaro_submit_report(
        report_owner, submission, fingerprint, platform, details,
        payment_digest, masked_number, evidence_path, evidence_type, evidence_size
    );

    if saved.payload_matches and (conversation_excerpt <> '' or recipient_ciphertext is not null) then
        insert into klaro_private.report_context (report_id, conversation_excerpt, recipient_ciphertext)
        select r.id, conversation_excerpt, recipient_ciphertext
        from klaro_private.reports r
        where r.owner_id = report_owner and r.submission_id = submission
        on conflict (report_id) do nothing;
    end if;
    return query select saved.reference, saved.status, saved.payload_matches;
end;
$$;

create function public.klaro_moderation_case_context(target uuid)
returns table (conversation_excerpt text, recipient_ciphertext text)
language sql stable security definer set search_path = ''
as $$
    select c.conversation_excerpt, c.recipient_ciphertext
    from klaro_private.report_context c where c.report_id = target;
$$;

revoke all on function public.klaro_submit_report_with_context(text, uuid, text, text, text, text, text, text, text, integer, text, text),
    public.klaro_moderation_case_context(uuid) from public, anon, authenticated;
grant execute on function public.klaro_submit_report_with_context(text, uuid, text, text, text, text, text, text, text, integer, text, text),
    public.klaro_moderation_case_context(uuid) to service_role;

commit;
