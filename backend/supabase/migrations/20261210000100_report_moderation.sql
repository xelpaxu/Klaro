begin;

alter table klaro_private.reports add column review_version integer not null default 0;

create table klaro_private.report_triage (
    report_id uuid primary key references klaro_private.reports(id) on delete cascade,
    attempt uuid not null,
    started_at timestamptz not null default now(),
    state text not null check (state in ('running', 'ready', 'unavailable')),
    model text,
    findings jsonb
);
alter table klaro_private.report_triage enable row level security;

create table klaro_private.moderation_decisions (
    report_id uuid not null references klaro_private.reports(id) on delete cascade,
    review_version integer not null,
    moderator_id text not null,
    previous_status text not null,
    decision text not null,
    reason text not null,
    public_summary text,
    decided_at timestamptz not null default now(),
    primary key (report_id, review_version)
);
alter table klaro_private.moderation_decisions enable row level security;

create function public.klaro_claim_triage(report_reference text, retry boolean)
returns table (id uuid, attempt uuid, platform text, details text, evidence_path text, evidence_type text)
language sql security definer set search_path = ''
as $$
    with claimed as (
        insert into klaro_private.report_triage as t (report_id, attempt, state)
        select r.id, gen_random_uuid(), 'running' from klaro_private.reports r
        where r.reference_number = report_reference and r.status in ('pending', 'needs_information')
        on conflict (report_id) do update set
            attempt = excluded.attempt, started_at = now(), state = 'running', model = null, findings = null
        where retry and (t.state = 'unavailable' or
                         (t.state = 'running' and t.started_at < now() - interval '2 minutes'))
        returning t.report_id, t.attempt
    )
    select r.id, c.attempt, r.source_platform, r.incident_details, e.object_path, e.content_type
    from claimed c join klaro_private.reports r on r.id = c.report_id
    left join klaro_private.report_evidence e on e.report_id = r.id;
$$;

create function public.klaro_finish_triage(target uuid, claim uuid, model_name text, result jsonb)
returns void language sql security definer set search_path = ''
as $$
    update klaro_private.report_triage
    set state = case when result is null then 'unavailable' else 'ready' end,
        model = model_name, findings = result
    where report_id = target and attempt = claim and state = 'running';
$$;

create function public.klaro_moderation_queue(queue_status text, before_id uuid)
returns table (
    id uuid, reference text, platform text, details text, status text, version integer,
    submitted_at timestamptz, masked_number text, has_evidence boolean, triage_state text,
    triage_model text, findings jsonb, last_reason text, public_summary text
)
language sql stable security definer set search_path = ''
as $$
    select r.id, r.reference_number, r.source_platform, r.incident_details, r.status, r.review_version,
           r.created_at, p.masked_display, e.report_id is not null,
           case when t.state = 'running' and t.started_at < now() - interval '2 minutes'
                then 'unavailable' else coalesce(t.state, 'waiting') end,
           t.model, t.findings, d.reason, r.sanitized_summary
    from klaro_private.reports r
    left join klaro_private.report_triage t on t.report_id = r.id
    left join klaro_private.report_evidence e on e.report_id = r.id
    left join lateral (
        select i.masked_display from klaro_private.report_payment_identifiers i
        where i.report_id = r.id order by i.digest limit 1
    ) p on true
    left join klaro_private.moderation_decisions d on d.report_id = r.id and d.review_version = r.review_version
    where r.status = queue_status and (
        before_id is null or (r.created_at, r.id) < (
            select b.created_at, b.id from klaro_private.reports b where b.id = before_id
        )
    )
    order by r.created_at desc, r.id desc limit 21;
$$;

create function public.klaro_moderation_evidence(target uuid)
returns table (object_path text, content_type text)
language sql stable security definer set search_path = ''
as $$
    select e.object_path, e.content_type from klaro_private.report_evidence e where e.report_id = target;
$$;

create function public.klaro_review_report(
    target uuid, expected_version integer, reviewer text, decision text, reason text, summary text
)
returns boolean language plpgsql security definer set search_path = ''
as $$
declare
    prior text;
begin
    if decision is null or reviewer is null or length(btrim(coalesce(reason, ''))) not between 1 and 1000
       or (decision = 'approved' and length(btrim(coalesce(summary, ''))) not between 1 and 500) then
        return false;
    end if;
    select r.status into prior from klaro_private.reports r
    where r.id = target and r.review_version = expected_version for update;
    if not found or not (
        (prior in ('pending', 'needs_information', 'paused') and decision in ('approved', 'rejected', 'needs_information') and prior <> decision)
        or (prior = 'approved' and decision = 'paused')
    ) then return false; end if;

    update klaro_private.reports set status = decision, review_version = expected_version + 1,
        sanitized_summary = case when decision = 'approved' then btrim(summary) else sanitized_summary end,
        approved_at = case when decision = 'approved' then now() else approved_at end
    where id = target;
    insert into klaro_private.moderation_decisions
        (report_id, review_version, moderator_id, previous_status, decision, reason, public_summary)
    values (target, expected_version + 1, reviewer, prior, decision, btrim(reason),
            case when decision = 'approved' then btrim(summary) end);
    return true;
end;
$$;

revoke all on function public.klaro_claim_triage(text, boolean), public.klaro_finish_triage(uuid, uuid, text, jsonb),
    public.klaro_moderation_queue(text, uuid), public.klaro_moderation_evidence(uuid),
    public.klaro_review_report(uuid, integer, text, text, text, text) from public, anon, authenticated;
grant execute on function public.klaro_claim_triage(text, boolean), public.klaro_finish_triage(uuid, uuid, text, jsonb),
    public.klaro_moderation_queue(text, uuid), public.klaro_moderation_evidence(uuid),
    public.klaro_review_report(uuid, integer, text, text, text, text) to service_role;

commit;
