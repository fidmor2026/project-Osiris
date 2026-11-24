alter table public.projects enable row level security;
alter table public.projects force row level security;

revoke all on public.projects from public, anon, authenticated;
grant select, insert, update, delete on public.projects to authenticated;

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

create policy "Osiris verified users read their own projects"
  on public.projects
  for select
  to authenticated
  using (
    owner_id = (select auth.uid())
    and coalesce((select auth.jwt() ->> 'is_anonymous')::boolean, false) = false
  );

create policy "Osiris verified users create their own projects"
  on public.projects
  for insert
  to authenticated
  with check (
    owner_id = (select auth.uid())
    and coalesce((select auth.jwt() ->> 'is_anonymous')::boolean, false) = false
  );

create policy "Osiris verified users update their own projects"
  on public.projects
  for update
  to authenticated
  using (
    owner_id = (select auth.uid())
    and coalesce((select auth.jwt() ->> 'is_anonymous')::boolean, false) = false
  )
  with check (
    owner_id = (select auth.uid())
    and coalesce((select auth.jwt() ->> 'is_anonymous')::boolean, false) = false
  );

create policy "Osiris verified users delete their own projects"
  on public.projects
  for delete
  to authenticated
  using (
    owner_id = (select auth.uid())
    and coalesce((select auth.jwt() ->> 'is_anonymous')::boolean, false) = false
  );

drop function if exists public.get_published_project(text);
drop function if exists public.get_omarket_listings();
