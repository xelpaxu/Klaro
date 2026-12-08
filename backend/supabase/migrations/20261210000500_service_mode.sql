begin;

create table klaro_private.service_settings (
    singleton boolean primary key default true check (singleton),
    mode text not null default 'online' check (mode in ('online', 'ai_off', 'paused')),
    updated_at timestamptz not null default now(),
    updated_by uuid
);

insert into klaro_private.service_settings default values;
alter table klaro_private.service_settings enable row level security;
revoke all on klaro_private.service_settings from public, anon, authenticated, service_role;

create function public.klaro_service_mode()
returns text
language sql stable security definer set search_path = ''
as $$
    select mode from klaro_private.service_settings where singleton;
$$;

create function public.klaro_service_status()
returns jsonb
language sql stable security definer set search_path = ''
as $$
    select jsonb_build_object('mode', mode, 'updatedAt', updated_at)
    from klaro_private.service_settings where singleton;
$$;

create function public.klaro_set_service_mode(next_mode text, operator_id uuid)
returns jsonb
language sql security definer set search_path = ''
as $$
    update klaro_private.service_settings
    set mode = next_mode, updated_at = clock_timestamp(), updated_by = operator_id
    where singleton
    returning jsonb_build_object('mode', mode, 'updatedAt', updated_at);
$$;

revoke all on function public.klaro_service_mode(), public.klaro_service_status(),
    public.klaro_set_service_mode(text, uuid) from public, anon, authenticated;
grant execute on function public.klaro_service_mode() to anon, service_role;
grant execute on function public.klaro_service_status(), public.klaro_set_service_mode(text, uuid) to service_role;

commit;
