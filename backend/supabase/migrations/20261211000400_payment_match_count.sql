begin;

create function public.klaro_check_payment_with_count(payment_digest text)
returns table (source_platform text, summary text, report_count bigint)
language sql stable security definer set search_path = ''
as $$
    select r.source_platform, r.sanitized_summary, count(*) over ()
    from klaro_private.report_payment_identifiers i
    join klaro_private.reports r on r.id = i.report_id
    where i.digest = payment_digest and r.status = 'approved'
    order by r.approved_at desc, r.id
    limit 1;
$$;

revoke all on function public.klaro_check_payment_with_count(text) from public, anon, authenticated;
grant execute on function public.klaro_check_payment_with_count(text) to service_role;

commit;
