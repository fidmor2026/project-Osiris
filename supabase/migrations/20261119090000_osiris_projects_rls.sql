alter table public.projects
  add column if not exists owner_id uuid references auth.users(id) on delete cascade,
  add column if not exists versions jsonb not null default '[]'::jsonb,
  add column if not exists updated_at timestamptz not null default now(),
  add column if not exists is_for_sale boolean not null default false,
  add column if not exists price numeric(10, 2);

alter table public.projects enable row level security;

revoke all on public.projects from public, anon, authenticated;
grant select (id, slug, name, type, code, is_published, is_for_sale, price, updated_at)
  on public.projects to anon;
grant select (
  id, slug, name, type, code, messages, is_published, created_at, updated_at,
  owner_id, versions, is_for_sale, price
) on public.projects to authenticated;
grant insert, update, delete on public.projects to authenticated;

do $$
declare existing_policy record;
begin
  for existing_policy in
    select policyname
    from pg_policies
    where schemaname = 'public' and tablename = 'projects'
  loop
    execute format(
      'drop policy %I on public.projects',
      existing_policy.policyname
    );
  end loop;
end
$$;

create policy "Osiris owners read their own projects"
  on public.projects
  for select
  to authenticated
  using (owner_id = (select auth.uid()));

create policy "Osiris anonymous visitors read published projects"
  on public.projects
  for select
  to anon
  using (is_published = true);

drop policy if exists "Osiris users create their own projects" on public.projects;
create policy "Osiris users create their own projects"
  on public.projects
  for insert
  to authenticated
  with check (owner_id = (select auth.uid()));

drop policy if exists "Osiris users update their own projects" on public.projects;
create policy "Osiris users update their own projects"
  on public.projects
  for update
  to authenticated
  using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()));

drop policy if exists "Osiris users delete their own projects" on public.projects;
create policy "Osiris users delete their own projects"
  on public.projects
  for delete
  to authenticated
  using (owner_id = (select auth.uid()));

create index if not exists projects_owner_updated_at_idx
  on public.projects (owner_id, updated_at desc);

create index if not exists projects_public_slug_idx
  on public.projects (slug)
  where is_published = true;

create unique index if not exists projects_slug_unique_idx
  on public.projects (slug);

create index if not exists projects_omarket_idx
  on public.projects (updated_at desc)
  where is_published = true and is_for_sale = true;

create or replace function public.get_published_project(target_slug text)
returns table (slug text, name text, type text, code text)
language sql
stable
security definer
set search_path = pg_catalog, public
as $$
  select project.slug, project.name, project.type, project.code
  from public.projects as project
  where project.slug = target_slug
    and project.is_published = true
  limit 1
$$;

create or replace function public.get_omarket_listings()
returns table (
  id uuid,
  slug text,
  name text,
  type text,
  price numeric,
  updated_at timestamptz
)
language sql
stable
security definer
set search_path = pg_catalog, public
as $$
  select project.id, project.slug, project.name, project.type,
    project.price, project.updated_at
  from public.projects as project
  where project.is_published = true
    and project.is_for_sale = true
    and project.price is not null
  order by project.updated_at desc
$$;

revoke all on function public.get_published_project(text) from public;
revoke all on function public.get_omarket_listings() from public;
grant execute on function public.get_published_project(text) to anon, authenticated;
grant execute on function public.get_omarket_listings() to anon, authenticated;
