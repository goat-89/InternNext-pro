-- Student recommendation feedback: lets a student hide an internship from
-- their recommendations or mark it as not relevant / helpful.
-- Run this after the core schema and RLS migrations.
--
-- Rows are strictly owner scoped. A student may only read or write their own
-- feedback. Administrators may read feedback for support and quality review.

create table if not exists public.recommendation_feedback (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.profiles(id) on delete cascade,
  internship_id uuid not null references public.internships(id) on delete cascade,
  feedback text not null default 'hidden',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint recommendation_feedback_feedback_check check (
    feedback in (
      'hidden',
      'not_relevant',
      'helpful'
    )
  ),
  constraint recommendation_feedback_unique_pair unique (
    student_id,
    internship_id
  )
);

create index if not exists recommendation_feedback_student_idx
on public.recommendation_feedback(student_id, created_at desc);

create index if not exists recommendation_feedback_internship_idx
on public.recommendation_feedback(internship_id);

create or replace function public.set_recommendation_feedback_updated_at()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists recommendation_feedback_set_updated_at
on public.recommendation_feedback;

create trigger recommendation_feedback_set_updated_at
before update
on public.recommendation_feedback
for each row
execute function public.set_recommendation_feedback_updated_at();

alter table public.recommendation_feedback enable row level security;

-- Owner can read their own feedback.
drop policy if exists "recommendation_feedback_owner_select"
on public.recommendation_feedback;

create policy "recommendation_feedback_owner_select"
on public.recommendation_feedback
for select
to authenticated
using (student_id = auth.uid());

-- Owner can create their own feedback.
drop policy if exists "recommendation_feedback_owner_insert"
on public.recommendation_feedback;

create policy "recommendation_feedback_owner_insert"
on public.recommendation_feedback
for insert
to authenticated
with check (student_id = auth.uid());

-- Owner can update their own feedback.
drop policy if exists "recommendation_feedback_owner_update"
on public.recommendation_feedback;

create policy "recommendation_feedback_owner_update"
on public.recommendation_feedback
for update
to authenticated
using (student_id = auth.uid())
with check (student_id = auth.uid());

-- Owner can delete their own feedback (un-hide).
drop policy if exists "recommendation_feedback_owner_delete"
on public.recommendation_feedback;

create policy "recommendation_feedback_owner_delete"
on public.recommendation_feedback
for delete
to authenticated
using (student_id = auth.uid());

-- Administrators may read feedback for quality and support review.
drop policy if exists "recommendation_feedback_admin_select"
on public.recommendation_feedback;

create policy "recommendation_feedback_admin_select"
on public.recommendation_feedback
for select
to authenticated
using (public.current_user_is_admin());

revoke all on public.recommendation_feedback from anon;
revoke all on public.recommendation_feedback from authenticated;
grant select, insert, update, delete
on public.recommendation_feedback to authenticated;
