-- Bento cloud storage: run this once in your Supabase project
-- (SQL Editor > New query > paste > Run). Running it again is safe.
--
-- It adds two tables, four functions and one private bucket. Everyone who
-- signs in reaches their own files only.

-- One row per user: which version of the file tree is the latest.
create table if not exists public.bento_trees (
  user_id uuid primary key references auth.users (id) on delete cascade,
  id uuid not null default gen_random_uuid(),
  revision bigint not null default 0
);

-- Files and folders. Contents are in the bucket, named by their hash.
create table if not exists public.bento_nodes (
  user_id uuid not null references auth.users (id) on delete cascade,
  id text not null check (length(id) between 1 and 64),
  name text not null check (length(name) between 1 and 1024),
  type text not null check (type in ('file', 'folder')),
  parent_id text,
  sort_order double precision,
  created_at bigint not null,
  updated_at bigint not null,
  hash text check (hash ~ '^[0-9a-f]{64}$'),
  encoding text check (encoding in ('text', 'bytes')),
  primary key (user_id, id)
);

create index if not exists bento_nodes_by_hash
  on public.bento_nodes (user_id, hash);

-- Who may do what: signed-in users, on their own rows.
alter table public.bento_trees enable row level security;
alter table public.bento_nodes enable row level security;

revoke all on public.bento_trees, public.bento_nodes from public, anon;
grant select, insert, update, delete
  on public.bento_trees, public.bento_nodes to authenticated;

drop policy if exists "Bento: own tree" on public.bento_trees;
create policy "Bento: own tree" on public.bento_trees
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "Bento: own files" on public.bento_nodes;
create policy "Bento: own files" on public.bento_nodes
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- The private bucket: every user has a folder named after their id.
insert into storage.buckets (id, name, public)
values ('bento-files', 'bento-files', false)
on conflict (id) do update set public = false;

drop policy if exists "Bento: read own contents" on storage.objects;
create policy "Bento: read own contents" on storage.objects
  for select to authenticated
  using (
    bucket_id = 'bento-files'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

drop policy if exists "Bento: add own contents" on storage.objects;
create policy "Bento: add own contents" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'bento-files'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

drop policy if exists "Bento: delete own contents" on storage.objects;
create policy "Bento: delete own contents" on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'bento-files'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

-- Lets the app see that this script was run.
create or replace function public.bento_version()
returns integer language sql immutable set search_path = ''
as $$ select 1 $$;

-- The whole tree and its version, read in one go.
create or replace function public.bento_tree()
returns jsonb language sql stable security invoker set search_path = ''
as $$
  select jsonb_build_object(
    'tree', (select t.id from public.bento_trees t
              where t.user_id = (select auth.uid())),
    'revision', coalesce((select t.revision from public.bento_trees t
              where t.user_id = (select auth.uid())), 0),
    'used', (select coalesce(sum((o.metadata ->> 'size')::bigint), 0)
               from storage.objects o
              where o.bucket_id = 'bento-files'
                and (storage.foldername(o.name))[1] = (select auth.uid())::text),
    'nodes', (select coalesce(jsonb_agg(jsonb_build_object(
                'id', n.id, 'name', n.name, 'type', n.type,
                'parentId', n.parent_id, 'order', n.sort_order,
                'createdAt', n.created_at, 'updatedAt', n.updated_at,
                'hash', n.hash, 'encoding', n.encoding)), '[]'::jsonb)
                from public.bento_nodes n
               where n.user_id = (select auth.uid()))
  )
$$;

-- Applies one upload to the tree: all of it, or nothing. Refused when
-- another device uploaded since `base`, so no upload undoes another.
create or replace function public.bento_commit(
  base bigint, upserts jsonb, deletes text[]
)
returns jsonb language plpgsql security invoker set search_path = ''
as $$
declare
  me uuid := auth.uid();
  tree public.bento_trees;
begin
  if me is null then
    raise sqlstate 'PT401' using message = 'bento: signed out';
  end if;
  insert into public.bento_trees (user_id) values (me)
    on conflict (user_id) do nothing;
  select * into tree from public.bento_trees t
    where t.user_id = me for update;
  if tree.revision <> base then
    raise sqlstate 'PT409' using message = 'bento: outdated';
  end if;
  if exists (
    select 1 from jsonb_array_elements(upserts) u
     where u ->> 'hash' is not null
       and not exists (
         select 1 from storage.objects o
          where o.bucket_id = 'bento-files'
            and o.name = me::text || '/' || (u ->> 'hash'))
  ) then
    raise sqlstate 'PT409' using message = 'bento: content missing';
  end if;

  delete from public.bento_nodes n
    where n.user_id = me and n.id = any (deletes);
  insert into public.bento_nodes as n (
    user_id, id, name, type, parent_id, sort_order,
    created_at, updated_at, hash, encoding)
  select me, u.id, u.name, u.type, u."parentId", u."order",
         u."createdAt", u."updatedAt", u.hash, u.encoding
    from jsonb_to_recordset(upserts) as u (
      id text, name text, type text, "parentId" text,
      "order" double precision, "createdAt" bigint, "updatedAt" bigint,
      hash text, encoding text)
  on conflict (user_id, id) do update set
    name = excluded.name, type = excluded.type,
    parent_id = excluded.parent_id, sort_order = excluded.sort_order,
    created_at = excluded.created_at, updated_at = excluded.updated_at,
    hash = excluded.hash, encoding = excluded.encoding;

  update public.bento_trees t set revision = t.revision + 1
    where t.user_id = me returning * into tree;
  return jsonb_build_object('tree', tree.id, 'revision', tree.revision);
end
$$;

-- Contents no file uses any more, for the app to delete. The last hour is
-- left out: another device may be in the middle of an upload.
create or replace function public.bento_unused()
returns setof text language sql stable security invoker set search_path = ''
as $$
  select o.name from storage.objects o
   where o.bucket_id = 'bento-files'
     and (storage.foldername(o.name))[1] = (select auth.uid())::text
     and o.created_at < now() - interval '1 hour'
     and not exists (
       select 1 from public.bento_nodes n
        where n.user_id = (select auth.uid())
          and o.name = n.user_id::text || '/' || n.hash)
   limit 1000
$$;

revoke execute on function
  public.bento_version(), public.bento_tree(),
  public.bento_commit(bigint, jsonb, text[]), public.bento_unused()
  from public, anon;
grant execute on function public.bento_version() to anon, authenticated;
grant execute on function
  public.bento_tree(), public.bento_commit(bigint, jsonb, text[]),
  public.bento_unused()
  to authenticated;

-- Makes the new functions reachable right away.
notify pgrst, 'reload schema';
