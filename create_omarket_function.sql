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

grant execute on function public.get_omarket_listings() to anon, authenticated;
