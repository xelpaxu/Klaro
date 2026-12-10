begin;

create table klaro_private.moderation_roles (
    clerk_user_id text primary key check (clerk_user_id ~ '^user_[A-Za-z0-9]+$'),
    role text not null check (role = 'admin')
);

alter table klaro_private.moderation_roles enable row level security;
revoke all on klaro_private.moderation_roles from public, anon, authenticated, service_role;

create function public.klaro_is_moderation_admin(clerk_user_id text)
returns boolean
language sql stable security definer set search_path = ''
as $$
    select exists (
        select 1
        from klaro_private.moderation_roles as account
        where account.clerk_user_id = $1 and account.role = 'admin'
    );
$$;

revoke all on function public.klaro_is_moderation_admin(text) from public, anon, authenticated;
grant execute on function public.klaro_is_moderation_admin(text) to service_role;

commit;
