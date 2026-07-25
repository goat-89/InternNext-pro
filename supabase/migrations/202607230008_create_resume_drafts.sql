-- Resume builder drafts (M19). Strictly private student documents: only the
-- owning student can read or write their drafts. There is intentionally no
-- employer or admin policy, so resume drafts are never exposed to anyone else.
-- Run this after the core schema and RLS migrations.

create table if not exists public.resume_drafts (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.profiles(id) on delete cascade,
  title text not null default 'My resume',
  content jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists resume_drafts_student_idx
on public.resume_drafts(student_id, updated_at desc);

create or replace function public.set_resume_drafts_updated_at()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists resume_drafts_set_updated_at
on public.resume_drafts;

create trigger resume_drafts_set_updated_at
before update
on public.resume_drafts
for each row
execute function public.set_resume_drafts_updated_at();

alter table public.resume_drafts enable row level security;

-- Owner-only across every operation. No admin or employer access.
drop policy if exists "resume_drafts_owner_select"
on public.resume_drafts;

create policy "resume_drafts_owner_select"
on public.resume_drafts
for select
to authenticated
using (student_id = auth.uid());

drop policy if exists "resume_drafts_owner_insert"
on public.resume_drafts;

create policy "resume_drafts_owner_insert"
on public.resume_drafts
for insert
to authenticated
with check (student_id = auth.uid());

drop policy if exists "resume_drafts_owner_update"
on public.resume_drafts;

create policy "resume_drafts_owner_update"
on public.resume_drafts
for update
to authenticated
using (student_id = auth.uid())
with check (student_id = auth.uid());

drop policy if exists "resume_drafts_owner_delete"
on public.resume_drafts;

create policy "resume_drafts_owner_delete"
on public.resume_drafts
for delete
to authenticated
using (student_id = auth.uid());

revoke all on public.resume_drafts from anon;
revoke all on public.resume_drafts from authenticated;
grant select, insert, update, delete
on public.resume_drafts to authenticated;
