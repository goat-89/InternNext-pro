-- Employer applicant tracking (ATS): private candidate reviews plus an
-- append-only status-change audit trail. Run this after the core schema and
-- RLS migrations.
--
-- Internal reviews (rating, tags, notes) live in a dedicated table that
-- students have no access to, so candidate notes are never exposed to
-- applicants even though a student can read their own application row.

-- Ownership helper: true when the current user is the employer who owns the
-- internship the application belongs to.
create or replace function public.employer_owns_application(
  p_application_id uuid
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.applications a
    join public.internships i on i.id = a.internship_id
    where a.id = p_application_id
      and i.employer_id = auth.uid()
  );
$$;

-- Private per-application review owned by the employer.
create table if not exists public.application_reviews (
  application_id uuid primary key
    references public.applications(id) on delete cascade,
  rating smallint not null default 0
    check (rating between 0 and 5),
  tags text[] not null default '{}',
  internal_note text,
  updated_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.application_reviews enable row level security;

-- Only the owning employer (or an admin) may read a review. There is NO
-- student policy, so applicants can never read review rows.
drop policy if exists "application_reviews_employer_select"
on public.application_reviews;

create policy "application_reviews_employer_select"
on public.application_reviews
for select
to authenticated
using (
  public.current_user_is_admin()
  or public.employer_owns_application(application_id)
);

drop policy if exists "application_reviews_employer_write"
on public.application_reviews;

create policy "application_reviews_employer_write"
on public.application_reviews
for all
to authenticated
using (
  public.employer_owns_application(application_id)
)
with check (
  public.employer_owns_application(application_id)
);

revoke all on public.application_reviews from anon;
revoke all on public.application_reviews from authenticated;
grant select, insert, update, delete
on public.application_reviews to authenticated;

-- Append-only audit of application status changes. Status is already visible
-- to the applicant, so the owning student may read their own timeline; no
-- internal notes are ever stored here.
create table if not exists public.application_events (
  id uuid primary key default gen_random_uuid(),
  application_id uuid not null
    references public.applications(id) on delete cascade,
  actor_id uuid references public.profiles(id) on delete set null,
  event_type text not null default 'status_change',
  from_status text,
  to_status text,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists application_events_application_idx
on public.application_events(application_id, created_at desc);

alter table public.application_events enable row level security;

drop policy if exists "application_events_read"
on public.application_events;

create policy "application_events_read"
on public.application_events
for select
to authenticated
using (
  public.current_user_is_admin()
  or public.employer_owns_application(application_id)
  or exists (
    select 1
    from public.applications a
    where a.id = application_id
      and a.student_id = auth.uid()
  )
);

-- Events are written only by the trigger / definer RPCs, never directly.
revoke all on public.application_events from anon;
revoke all on public.application_events from authenticated;
grant select on public.application_events to authenticated;

-- Records every status change (single, bulk, interview, moderation) with the
-- acting user, giving employers an auditable candidate history.
create or replace function public.log_application_status_change()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.status is distinct from old.status then
    insert into public.application_events (
      application_id,
      actor_id,
      event_type,
      from_status,
      to_status
    )
    values (
      new.id,
      auth.uid(),
      'status_change',
      old.status,
      new.status
    );
  end if;

  return new;
end;
$$;

drop trigger if exists applications_log_status_change
on public.applications;

create trigger applications_log_status_change
after update of status
on public.applications
for each row
execute function public.log_application_status_change();

-- Employer sets the private review for one of their applicants.
create or replace function public.set_application_review(
  p_application_id uuid,
  p_rating integer default 0,
  p_tags text[] default '{}',
  p_internal_note text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  clean_rating smallint := least(greatest(coalesce(p_rating, 0), 0), 5);
  clean_note text := nullif(left(trim(coalesce(p_internal_note, '')), 4000), '');
  clean_tags text[];
  saved public.application_reviews;
begin
  if not public.employer_owns_application(p_application_id) then
    raise exception 'You are not authorized to review this application.';
  end if;

  -- First eight distinct, trimmed, non-empty tags, each capped at 24 chars.
  select array_agg(tag)
  into clean_tags
  from (
    select distinct on (lower(t.tag)) t.tag
    from (
      select left(trim(value), 24) as tag
      from unnest(coalesce(p_tags, '{}')) as value
      where trim(coalesce(value, '')) <> ''
    ) t
    limit 8
  ) deduped;

  insert into public.application_reviews (
    application_id,
    rating,
    tags,
    internal_note,
    updated_by,
    updated_at
  )
  values (
    p_application_id,
    clean_rating,
    coalesce(clean_tags, '{}'),
    clean_note,
    auth.uid(),
    now()
  )
  on conflict (application_id) do update
  set
    rating = excluded.rating,
    tags = excluded.tags,
    internal_note = excluded.internal_note,
    updated_by = excluded.updated_by,
    updated_at = now()
  returning *
  into saved;

  return to_jsonb(saved);
end;
$$;

-- Employer moves several owned applications to a new pipeline stage at once.
create or replace function public.bulk_update_application_status(
  p_application_ids uuid[],
  p_status text
)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  affected integer;
begin
  if p_status not in (
    'applied',
    'under_review',
    'shortlisted',
    'interview_scheduled',
    'selected',
    'rejected'
  ) then
    raise exception 'Invalid application status.';
  end if;

  update public.applications a
  set
    status = p_status,
    updated_at = now()
  from public.internships i
  where a.internship_id = i.id
    and i.employer_id = auth.uid()
    and a.id = any(coalesce(p_application_ids, '{}'))
    and a.status <> 'withdrawn'
    and a.status <> p_status;

  get diagnostics affected = row_count;

  return affected;
end;
$$;

revoke all on function public.employer_owns_application(uuid) from public;
revoke all on function public.set_application_review(uuid, integer, text[], text) from public;
revoke all on function public.bulk_update_application_status(uuid[], text) from public;

grant execute on function public.employer_owns_application(uuid) to authenticated;
grant execute on function public.set_application_review(uuid, integer, text[], text) to authenticated;
grant execute on function public.bulk_update_application_status(uuid[], text) to authenticated;
