begin;

create table klaro_private.chat_conversations (
    id uuid primary key,
    owner_id text not null,
    title text not null check (length(title) between 1 and 100),
    updated_at timestamptz not null default clock_timestamp()
);
create index on klaro_private.chat_conversations (owner_id, updated_at desc, id desc);

create table klaro_private.chat_messages (
    conversation_id uuid not null references klaro_private.chat_conversations(id) on delete cascade,
    id uuid not null,
    position bigint generated always as identity,
    role text not null check (role in ('user', 'assistant')),
    body text not null check (length(body) between 1 and 2000),
    payment_check jsonb,
    created_at timestamptz not null default clock_timestamp(),
    primary key (conversation_id, id)
);
create index on klaro_private.chat_messages (conversation_id, position desc);

alter table klaro_private.chat_conversations enable row level security;
alter table klaro_private.chat_messages enable row level security;

create function public.klaro_chat_conversations(
    chat_owner text, before_time timestamptz, before_id uuid, search_text text
)
returns table (id uuid, title text, updated_at timestamptz)
language sql stable security definer set search_path = ''
as $$
    select c.id, c.title, c.updated_at
    from klaro_private.chat_conversations c
    where c.owner_id = chat_owner
      and (before_time is null or (c.updated_at, c.id) < (before_time, before_id))
      and (search_text = '' or strpos(lower(c.title), lower(search_text)) > 0 or exists (
          select 1 from klaro_private.chat_messages m
          where m.conversation_id = c.id and strpos(lower(m.body), lower(search_text)) > 0
      ))
    order by c.updated_at desc, c.id desc limit 21;
$$;

create function public.klaro_chat_messages(chat_owner text, thread_id uuid, before_id uuid)
returns table (id uuid, role text, body text, payment_check jsonb, created_at timestamptz)
language sql stable security definer set search_path = ''
as $$
    select m.id, m.role, m.body, m.payment_check, m.created_at
    from klaro_private.chat_messages m
    join klaro_private.chat_conversations c on c.id = m.conversation_id
    where c.owner_id = chat_owner and c.id = thread_id
      and (before_id is null or m.position < (
          select b.position from klaro_private.chat_messages b where b.conversation_id = c.id and b.id = before_id
      ))
    order by m.position desc limit 31;
$$;

create function public.klaro_append_chat_messages(chat_owner text, thread_id uuid, entries jsonb)
returns boolean
language plpgsql security definer set search_path = ''
as $$
declare
    inserted integer;
begin
    if jsonb_array_length(entries) not between 1 and 40 then return false; end if;

    insert into klaro_private.chat_conversations (id, owner_id, title)
    values (thread_id, chat_owner, left(regexp_replace(entries->0->>'body', '[[:space:]]+', ' ', 'g'), 100))
    on conflict (id) do nothing;

    perform 1 from klaro_private.chat_conversations c
    where c.id = thread_id and c.owner_id = chat_owner for update;
    if not found then return false; end if;

    if exists (
        select 1 from jsonb_array_elements(entries) e
        join klaro_private.chat_messages m on m.conversation_id = thread_id and m.id = (e->>'id')::uuid
        where (m.body, m.role) is distinct from (e->>'body', e->>'role')
    ) then return false; end if;

    insert into klaro_private.chat_messages (conversation_id, id, role, body, payment_check)
    select thread_id, (entry->>'id')::uuid, entry->>'role', entry->>'body',
           nullif(entry->'payment_check', 'null'::jsonb)
    from jsonb_array_elements(entries) with ordinality as input(entry, ordinal)
    order by ordinal
    on conflict (conversation_id, id) do nothing;
    get diagnostics inserted = row_count;

    if inserted > 0 then
        update klaro_private.chat_conversations set updated_at = clock_timestamp() where id = thread_id;
    end if;
    return true;
end;
$$;

revoke all on function public.klaro_chat_conversations(text, timestamptz, uuid, text),
    public.klaro_chat_messages(text, uuid, uuid), public.klaro_append_chat_messages(text, uuid, jsonb)
    from public, anon, authenticated;
grant execute on function public.klaro_chat_conversations(text, timestamptz, uuid, text),
    public.klaro_chat_messages(text, uuid, uuid), public.klaro_append_chat_messages(text, uuid, jsonb)
    to service_role;

commit;
