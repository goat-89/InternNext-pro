-- Interview calendar + scorecards (M18). Adds an explicit interview time zone
-- and duration to applications (student-visible), and a private employer
-- scorecard table that applicants can never read.
-- Run this after the core schema, RLS, and application_reviews migrations.

alter table public.applications
  add column if not exists interview_timezone text,
  add column if not exists interview_duration_minutes integer;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'applications_interview_duration_check'
  ) then
    alter table public.applications
      add constraint applications_interview_duration_check
      check (
        interview_duration_minutes is null
        or (interview_duration_minutes between 5 and 600)
      );
  end if;
end;
$$;

-- Private per-application interview scorecard, employer-only.
create table if not exists public.interview_scorecards (
  application_id uuid primary key
    references public.applications(id) on delete cascade,
  rating smallint not null default 0
    check (rating between 0 and 5),
  recommendation text
    check (
      recommendation is null
      or recommendation in (
        'strong_yes',
        'yes',
        'maybe',
        'no'
      )
    ),
  strengths text,
  concerns text,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.interview_scorecards enable row level security;

-- Only the owning employer (or an admin) may read a scorecard. No student
-- policy exists, so applicants can never read interview scorecards.
drop policy if exists "interview_scorecards_employer_select"
on public.interview_scorecards;

create policy "interview_scorecards_employer_select"
on public.interview_scorecards
for select
to authenticated
using (
  public.current_user_is_admin()
  or public.employer_owns_application(application_id)
);

drop policy if exists "interview_scorecards_employer_write"
on public.interview_scorecards;

create policy "interview_scorecards_employer_write"
on public.interview_scorecards
for all
to authenticated
using (
  public.employer_owns_application(application_id)
)
with check (
  public.employer_owns_application(application_id)
);

revoke all on public.interview_scorecards from anon;
revoke all on public.interview_scorecards from authenticated;
grant select, insert, update, delete
on public.interview_scorecards to authenticated;

-- Employer records or updates the interview scorecard for their applicant.
create or replace function public.set_interview_scorecard(
  p_application_id uuid,
  p_rating integer default 0,
  p_recommendation text default null,
  p_strengths text default null,
  p_concerns text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  clean_rating smallint := least(greatest(coalesce(p_rating, 0), 0), 5);
  clean_recommendation text := nullif(trim(coalesce(p_recommendation, '')), '');
  clean_strengths text := nullif(left(trim(coalesce(p_strengths, '')), 4000), '');
  clean_concerns text := nullif(left(trim(coalesce(p_concerns, '')), 4000), '');
  saved public.interview_scorecards;
begin
  if not public.employer_owns_application(p_application_id) then
    raise exception 'You are not authorized to score this interview.';
  end if;

  if clean_recommendation is not null
    and clean_recommendation not in ('strong_yes', 'yes', 'maybe', 'no')
  then
    raise exception 'Invalid interview recommendation.';
  end if;

  insert into public.interview_scorecards (
    application_id,
    rating,
    recommendation,
    strengths,
    concerns,
    created_by,
    updated_at
  )
  values (
    p_application_id,
    clean_rating,
    clean_recommendation,
    clean_strengths,
    clean_concerns,
    auth.uid(),
    now()
  )
  on conflict (application_id) do update
  set
    rating = excluded.rating,
    recommendation = excluded.recommendation,
    strengths = excluded.strengths,
    concerns = excluded.concerns,
    created_by = excluded.created_by,
    updated_at = now()
  returning * into saved;

  return to_jsonb(saved);
end;
$$;

revoke all on function public.set_interview_scorecard(uuid, integer, text, text, text) from public;
grant execute on function public.set_interview_scorecard(uuid, integer, text, text, text) to authenticated;
