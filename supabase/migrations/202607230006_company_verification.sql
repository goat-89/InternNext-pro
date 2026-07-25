-- Company & employer verification: a trust axis separate from listing
-- approval. Employers request a verification level and attach private
-- documents; administrators approve / reject / request changes, and every
-- decision is written to the admin audit log.
-- Run this after the core schema, RLS, and admin moderation migrations.

alter table public.companies
  add column if not exists verification_level text not null default 'unverified',
  add column if not exists verification_reviewed_at timestamptz,
  add column if not exists verification_reviewed_by uuid references public.profiles(id) on delete set null;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'companies_verification_level_check'
  ) then
    alter table public.companies
      add constraint companies_verification_level_check
      check (
        verification_level in (
          'unverified',
          'basic',
          'verified',
          'premium'
        )
      );
  end if;
end;
$$;

create table if not exists public.company_verification_requests (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  submitted_by uuid references public.profiles(id) on delete set null,
  requested_level text not null default 'basic',
  status text not null default 'submitted',
  documents jsonb not null default '[]'::jsonb,
  applicant_note text,
  admin_note text,
  reviewed_by uuid references public.profiles(id) on delete set null,
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint company_verification_requests_level_check check (
    requested_level in ('basic', 'verified', 'premium')
  ),
  constraint company_verification_requests_status_check check (
    status in (
      'submitted',
      'approved',
      'rejected',
      'changes_requested'
    )
  )
);

create index if not exists company_verification_requests_status_idx
on public.company_verification_requests(status, created_at desc);

create index if not exists company_verification_requests_company_idx
on public.company_verification_requests(company_id, created_at desc);

create or replace function public.set_company_verification_requests_updated_at()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists company_verification_requests_set_updated_at
on public.company_verification_requests;

create trigger company_verification_requests_set_updated_at
before update
on public.company_verification_requests
for each row
execute function public.set_company_verification_requests_updated_at();

alter table public.company_verification_requests enable row level security;

-- Company owner may read their own requests; admins may read all.
drop policy if exists "company_verification_requests_read"
on public.company_verification_requests;

create policy "company_verification_requests_read"
on public.company_verification_requests
for select
to authenticated
using (
  public.current_user_is_admin()
  or exists (
    select 1
    from public.companies c
    where c.id = company_id
      and c.owner_id = auth.uid()
  )
);

-- Writes flow only through the secure definer RPCs below.
revoke all on public.company_verification_requests from anon;
revoke all on public.company_verification_requests from authenticated;
grant select on public.company_verification_requests to authenticated;

-- Private bucket for verification documents.
insert into storage.buckets (
  id,
  name,
  public,
  file_size_limit,
  allowed_mime_types
)
values (
  'verification-documents',
  'verification-documents',
  false,
  10485760,
  array[
    'application/pdf',
    'image/jpeg',
    'image/png',
    'image/webp'
  ]
)
on conflict (id) do update
set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "verification_documents_owner_insert" on storage.objects;
drop policy if exists "verification_documents_owner_select" on storage.objects;
drop policy if exists "verification_documents_owner_delete" on storage.objects;
drop policy if exists "verification_documents_admin_select" on storage.objects;

create policy "verification_documents_owner_insert"
on storage.objects
for insert
to authenticated
with check (
  bucket_id = 'verification-documents'
  and split_part(name, '/', 1) = auth.uid()::text
  and public.current_user_is_employer()
);

create policy "verification_documents_owner_select"
on storage.objects
for select
to authenticated
using (
  bucket_id = 'verification-documents'
  and split_part(name, '/', 1) = auth.uid()::text
);

create policy "verification_documents_owner_delete"
on storage.objects
for delete
to authenticated
using (
  bucket_id = 'verification-documents'
  and split_part(name, '/', 1) = auth.uid()::text
);

create policy "verification_documents_admin_select"
on storage.objects
for select
to authenticated
using (
  bucket_id = 'verification-documents'
  and public.current_user_is_admin()
);

-- Employer owner submits or updates a verification request.
create or replace function public.submit_company_verification(
  p_company_id uuid,
  p_requested_level text,
  p_documents jsonb default '[]'::jsonb,
  p_note text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  clean_level text := coalesce(nullif(trim(p_requested_level), ''), 'basic');
  clean_note text := nullif(left(trim(coalesce(p_note, '')), 2000), '');
  clean_docs jsonb := public.jsonb_object_array(p_documents, 10);
  owns boolean;
  existing_id uuid;
  saved public.company_verification_requests;
begin
  select exists (
    select 1
    from public.companies c
    where c.id = p_company_id
      and c.owner_id = auth.uid()
  )
  into owns;

  if not owns then
    raise exception 'You can only verify a company you own.';
  end if;

  if clean_level not in ('basic', 'verified', 'premium') then
    raise exception 'Invalid verification level.';
  end if;

  -- Reuse an open request (submitted or changes requested) if one exists.
  select id
  into existing_id
  from public.company_verification_requests
  where company_id = p_company_id
    and status in ('submitted', 'changes_requested')
  order by created_at desc
  limit 1;

  if existing_id is not null then
    update public.company_verification_requests
    set
      requested_level = clean_level,
      documents = clean_docs,
      applicant_note = clean_note,
      status = 'submitted',
      submitted_by = auth.uid()
    where id = existing_id
    returning * into saved;
  else
    insert into public.company_verification_requests (
      company_id,
      submitted_by,
      requested_level,
      documents,
      applicant_note,
      status
    )
    values (
      p_company_id,
      auth.uid(),
      clean_level,
      clean_docs,
      clean_note,
      'submitted'
    )
    returning * into saved;
  end if;

  return to_jsonb(saved);
end;
$$;

-- Administrator reviews a verification request. On approval the company's
-- verification level is set. Every decision is audit logged.
create or replace function public.review_company_verification(
  p_request_id uuid,
  p_decision text,
  p_level text default null,
  p_note text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  clean_note text := nullif(left(trim(coalesce(p_note, '')), 2000), '');
  new_status text;
  approved_level text;
  old_request public.company_verification_requests;
  updated_request public.company_verification_requests;
  old_company public.companies;
  updated_company public.companies;
begin
  if not public.current_user_is_admin() then
    raise exception 'Administrator access is required.';
  end if;

  new_status := case p_decision
    when 'approve' then 'approved'
    when 'reject' then 'rejected'
    when 'request_changes' then 'changes_requested'
    else null
  end;

  if new_status is null then
    raise exception 'Invalid verification decision.';
  end if;

  select *
  into old_request
  from public.company_verification_requests
  where id = p_request_id
  for update;

  if not found then
    raise exception 'Verification request not found.';
  end if;

  if p_decision = 'approve' then
    approved_level := coalesce(
      nullif(trim(p_level), ''),
      old_request.requested_level
    );

    if approved_level not in ('basic', 'verified', 'premium') then
      raise exception 'Invalid verification level.';
    end if;
  end if;

  update public.company_verification_requests
  set
    status = new_status,
    admin_note = clean_note,
    reviewed_by = auth.uid(),
    reviewed_at = now()
  where id = p_request_id
  returning * into updated_request;

  if p_decision = 'approve' then
    select *
    into old_company
    from public.companies
    where id = old_request.company_id
    for update;

    update public.companies
    set
      verification_level = approved_level,
      verification_reviewed_at = now(),
      verification_reviewed_by = auth.uid(),
      updated_at = now()
    where id = old_request.company_id
    returning * into updated_company;

    perform public.audit_admin_action(
      'company',
      updated_company.id::text,
      'set_verification_level',
      to_jsonb(old_company),
      to_jsonb(updated_company)
    );
  end if;

  -- admin_audit_logs.entity_type is constrained to a fixed set; a verification
  -- review is a company-scoped action, so it is logged against the company.
  perform public.audit_admin_action(
    'company',
    old_request.company_id::text,
    'review_verification_' || p_decision,
    to_jsonb(old_request),
    to_jsonb(updated_request)
  );

  return to_jsonb(updated_request);
end;
$$;

revoke all on function public.submit_company_verification(uuid, text, jsonb, text) from public;
revoke all on function public.review_company_verification(uuid, text, text, text) from public;

grant execute on function public.submit_company_verification(uuid, text, jsonb, text) to authenticated;
grant execute on function public.review_company_verification(uuid, text, text, text) to authenticated;
