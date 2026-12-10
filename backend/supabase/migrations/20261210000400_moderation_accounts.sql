begin;

create table klaro_private.moderation_accounts (
    id uuid primary key default gen_random_uuid(),
    username text not null unique check (username ~ '^[a-z0-9][a-z0-9_.-]{2,31}$'),
    password_hash text not null check (password_hash ~ '^[0-9a-f]{32}:[0-9a-f]{128}$'),
    enabled boolean not null default true
);

create table klaro_private.moderation_sessions (
    token_hash text primary key,
    account_id uuid not null references klaro_private.moderation_accounts(id) on delete cascade,
    expires_at timestamptz not null default (now() + interval '8 hours')
);
create index on klaro_private.moderation_sessions (expires_at);

create table klaro_private.moderation_login_limits (
    scope text primary key,
    attempts integer not null,
    resets_at timestamptz not null
);

alter table klaro_private.moderation_accounts enable row level security;
alter table klaro_private.moderation_sessions enable row level security;
alter table klaro_private.moderation_login_limits enable row level security;
revoke all on klaro_private.moderation_accounts, klaro_private.moderation_sessions,
    klaro_private.moderation_login_limits from public, anon, authenticated, service_role;

create function klaro_private.take_moderation_login_attempt(bucket text, duration interval, max_attempts integer)
returns boolean
language sql set search_path = ''
as $$
    with attempt as (
        insert into klaro_private.moderation_login_limits as limits (scope, attempts, resets_at)
        values (bucket, 1, now() + duration)
        on conflict (scope) do update
        set attempts = case when limits.resets_at <= now() then 1 else limits.attempts + 1 end,
            resets_at = case when limits.resets_at <= now() then now() + duration else limits.resets_at end
        where limits.resets_at <= now() or limits.attempts < max_attempts
        returning 1
    )
    select exists (select 1 from attempt);
$$;

create function public.klaro_moderation_login_candidate(login_name text)
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
    account klaro_private.moderation_accounts%rowtype;
begin
    if not klaro_private.take_moderation_login_attempt('global', interval '1 minute', 40) then
        return '{"limited":true}'::jsonb;
    end if;
    select * into account from klaro_private.moderation_accounts
        where username = login_name and enabled;
    if not found then
        return '{}'::jsonb;
    end if;
    if not klaro_private.take_moderation_login_attempt(account.id::text, interval '15 minutes', 8) then
        return '{}'::jsonb;
    end if;
    return jsonb_build_object('id', account.id, 'hash', account.password_hash);
end;
$$;

create function public.klaro_start_moderation_session(admin_id uuid, verified_hash text, session_hash text)
returns boolean
language plpgsql security definer set search_path = ''
as $$
begin
    perform 1 from klaro_private.moderation_accounts
        where id = admin_id and enabled and password_hash = verified_hash for share;
    if not found then
        return false;
    end if;
    delete from klaro_private.moderation_sessions where expires_at <= now();
    insert into klaro_private.moderation_sessions (token_hash, account_id) values (session_hash, admin_id);
    delete from klaro_private.moderation_login_limits where scope = admin_id::text;
    return true;
end;
$$;

create function public.klaro_moderation_session_owner(session_hash text)
returns uuid
language sql stable security definer set search_path = ''
as $$
    select account.id
    from klaro_private.moderation_sessions as session
    join klaro_private.moderation_accounts as account on account.id = session.account_id
    where session.token_hash = session_hash and session.expires_at > now() and account.enabled;
$$;

create function public.klaro_end_moderation_session(session_hash text)
returns void
language sql security definer set search_path = ''
as $$
    delete from klaro_private.moderation_sessions where token_hash = session_hash;
$$;

create function klaro_private.revoke_changed_moderator_sessions()
returns trigger
language plpgsql set search_path = ''
as $$
begin
    delete from klaro_private.moderation_sessions where account_id = new.id;
    return null;
end;
$$;

create trigger revoke_changed_moderator_sessions
after update of password_hash, enabled on klaro_private.moderation_accounts
for each row
when (old.password_hash is distinct from new.password_hash or old.enabled is distinct from new.enabled)
execute function klaro_private.revoke_changed_moderator_sessions();

revoke all on function klaro_private.take_moderation_login_attempt(text, interval, integer) from public;
revoke all on function klaro_private.revoke_changed_moderator_sessions() from public;
revoke all on function public.klaro_moderation_login_candidate(text),
    public.klaro_start_moderation_session(uuid, text, text), public.klaro_moderation_session_owner(text),
    public.klaro_end_moderation_session(text) from public, anon, authenticated;
grant execute on function public.klaro_moderation_login_candidate(text),
    public.klaro_start_moderation_session(uuid, text, text), public.klaro_moderation_session_owner(text),
    public.klaro_end_moderation_session(text) to service_role;

commit;
