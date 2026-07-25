-- Advanced internship search support: indexes for the server-side filters and
-- a facets RPC that powers the search sidebar's category / industry / work-mode
-- options and stipend ceiling. Run this after the core schema migration.

create extension if not exists pg_trgm with schema extensions;

-- Equality / range filter indexes.
create index if not exists internships_category_idx
on public.internships (category);

create index if not exists internships_work_mode_idx
on public.internships (work_mode);

create index if not exists internships_start_date_idx
on public.internships (start_date);

-- Array-overlap filter on required skills (&&).
create index if not exists internships_skills_required_gin_idx
on public.internships using gin (skills_required);

-- Trigram indexes for case-insensitive keyword (ilike) search. These are a
-- performance optimization only -- ilike still works without them -- so if the
-- pg_trgm operator class is unavailable the migration degrades gracefully
-- instead of failing.
do $$
begin
  create index if not exists internships_title_trgm_idx
  on public.internships using gin (title extensions.gin_trgm_ops);

  create index if not exists internships_location_trgm_idx
  on public.internships using gin (location extensions.gin_trgm_ops);
exception
  when undefined_object then
    raise notice 'pg_trgm operator class unavailable; skipping trigram indexes.';
end;
$$;

-- Distinct filter options for approved, non-expired internships. Public data,
-- so anon and authenticated may both call it.
create or replace function public.get_internship_facets()
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select jsonb_build_object(
    'categories', coalesce((
      select jsonb_agg(distinct i.category order by i.category)
      from public.internships i
      where i.status = 'approved'
        and i.deadline >= current_date
        and i.category is not null
        and i.category <> ''
    ), '[]'::jsonb),
    'industries', coalesce((
      select jsonb_agg(distinct c.industry order by c.industry)
      from public.internships i
      join public.companies c on c.id = i.company_id
      where i.status = 'approved'
        and i.deadline >= current_date
        and c.industry is not null
        and c.industry <> ''
    ), '[]'::jsonb),
    'work_modes', coalesce((
      select jsonb_agg(distinct i.work_mode order by i.work_mode)
      from public.internships i
      where i.status = 'approved'
        and i.deadline >= current_date
    ), '[]'::jsonb),
    'max_stipend', coalesce((
      select max(i.stipend_max)
      from public.internships i
      where i.status = 'approved'
        and i.deadline >= current_date
    ), 0)
  );
$$;

revoke all on function public.get_internship_facets() from public;
grant execute on function public.get_internship_facets() to anon, authenticated;
