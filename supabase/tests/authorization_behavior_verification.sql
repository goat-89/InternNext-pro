-- STAGING ONLY.
-- This script creates synthetic users and rows inside one transaction, tests
-- authorization as real database roles, and rolls everything back.

begin;

create or replace function pg_temp.assert_true(
  condition boolean,
  failure_message text
)
returns void
language plpgsql
as $$
begin
  if condition is not true then
    raise exception 'Authorization assertion failed: %', failure_message;
  end if;
end;
$$;

create or replace function pg_temp.expect_denied(
  statement_to_run text,
  failure_message text
)
returns void
language plpgsql
as $$
declare
  affected_rows bigint;
begin
  begin
    execute statement_to_run;
    get diagnostics affected_rows = row_count;

    if affected_rows = 0 then
      return;
    end if;
  exception
    when insufficient_privilege
      or raise_exception
      or check_violation
      or foreign_key_violation
    then
      return;
  end;

  raise exception
    'Authorization assertion failed: %',
    failure_message;
end;
$$;

insert into auth.users (
  id,
  aud,
  role,
  email,
  encrypted_password,
  email_confirmed_at,
  raw_app_meta_data,
  raw_user_meta_data,
  created_at,
  updated_at
)
values
  (
    '10000000-0000-0000-0000-000000000001',
    'authenticated',
    'authenticated',
    'authz-student-a@example.invalid',
    'not-a-login-password',
    now(),
    '{"provider":"email","providers":["email"]}',
    '{"role":"student","full_name":"Authz Student A"}',
    now(),
    now()
  ),
  (
    '10000000-0000-0000-0000-000000000002',
    'authenticated',
    'authenticated',
    'authz-student-b@example.invalid',
    'not-a-login-password',
    now(),
    '{"provider":"email","providers":["email"]}',
    '{"role":"student","full_name":"Authz Student B"}',
    now(),
    now()
  ),
  (
    '10000000-0000-0000-0000-000000000003',
    'authenticated',
    'authenticated',
    'authz-suspended@example.invalid',
    'not-a-login-password',
    now(),
    '{"provider":"email","providers":["email"]}',
    '{"role":"student","full_name":"Authz Suspended"}',
    now(),
    now()
  ),
  (
    '20000000-0000-0000-0000-000000000001',
    'authenticated',
    'authenticated',
    'authz-employer-a@example.invalid',
    'not-a-login-password',
    now(),
    '{"provider":"email","providers":["email"]}',
    '{"role":"employer","full_name":"Authz Employer A"}',
    now(),
    now()
  ),
  (
    '20000000-0000-0000-0000-000000000002',
    'authenticated',
    'authenticated',
    'authz-employer-b@example.invalid',
    'not-a-login-password',
    now(),
    '{"provider":"email","providers":["email"]}',
    '{"role":"employer","full_name":"Authz Employer B"}',
    now(),
    now()
  ),
  (
    '90000000-0000-0000-0000-000000000001',
    'authenticated',
    'authenticated',
    'authz-admin@example.invalid',
    'not-a-login-password',
    now(),
    '{"provider":"email","providers":["email"]}',
    '{"role":"student","full_name":"Authz Admin"}',
    now(),
    now()
  );

update public.profiles
set role = 'admin'
where id = '90000000-0000-0000-0000-000000000001';

update public.profiles
set account_status = 'suspended'
where id = '10000000-0000-0000-0000-000000000003';

insert into public.companies (
  id,
  owner_id,
  name,
  slug,
  status
)
values
  (
    '30000000-0000-0000-0000-000000000001',
    '20000000-0000-0000-0000-000000000001',
    'Authorization Company A',
    'authorization-company-a',
    'approved'
  ),
  (
    '30000000-0000-0000-0000-000000000002',
    '20000000-0000-0000-0000-000000000002',
    'Authorization Company B',
    'authorization-company-b',
    'pending'
  );

insert into public.internships (
  id,
  employer_id,
  company_id,
  title,
  category,
  location,
  work_mode,
  compensation_type,
  description,
  deadline,
  status
)
values
  (
    '40000000-0000-0000-0000-000000000001',
    '20000000-0000-0000-0000-000000000001',
    '30000000-0000-0000-0000-000000000001',
    'Authorization Internship A',
    'Engineering',
    'Remote',
    'remote',
    'paid',
    'Synthetic staging internship used only to verify role-separated database authorization. This temporary fixture is rolled back when the verification finishes.',
    current_date + 30,
    'approved'
  ),
  (
    '40000000-0000-0000-0000-000000000002',
    '20000000-0000-0000-0000-000000000002',
    '30000000-0000-0000-0000-000000000002',
    'Authorization Internship B',
    'Engineering',
    'Remote',
    'remote',
    'paid',
    'Synthetic staging internship used only to verify role-separated database authorization. This temporary fixture is rolled back when the verification finishes.',
    current_date + 30,
    'draft'
  );

insert into public.applications (
  id,
  internship_id,
  student_id,
  resume_path,
  status,
  employer_notes
)
values (
  '50000000-0000-0000-0000-000000000001',
  '40000000-0000-0000-0000-000000000001',
  '10000000-0000-0000-0000-000000000001',
  '10000000-0000-0000-0000-000000000001/resume.pdf',
  'applied',
  'Private employer note'
);

insert into storage.objects (
  id,
  bucket_id,
  name
)
values
  (
    '60000000-0000-0000-0000-000000000001',
    'student-resumes',
    '10000000-0000-0000-0000-000000000001/resume.pdf'
  ),
  (
    '60000000-0000-0000-0000-000000000002',
    'student-avatars',
    '10000000-0000-0000-0000-000000000001/avatar.png'
  );

set local role anon;
select set_config(
  'request.jwt.claims',
  '{"role":"anon"}',
  true
);

select pg_temp.expect_denied(
  $statement$
    select *
    from public.profiles
  $statement$,
  'anonymous users can read profiles'
);

select pg_temp.assert_true(
  (
    select count(*)
    from public.internships
    where id = '40000000-0000-0000-0000-000000000001'
  ) = 1,
  'anonymous users cannot read an approved active internship'
);

select pg_temp.assert_true(
  (
    select count(*)
    from public.internships
    where id = '40000000-0000-0000-0000-000000000002'
  ) = 0,
  'anonymous users can read a draft internship'
);

reset role;

set local role authenticated;
select set_config(
  'request.jwt.claims',
  '{"sub":"10000000-0000-0000-0000-000000000001","role":"authenticated"}',
  true
);

select pg_temp.assert_true(
  (
    select count(*)
    from public.profiles
    where id = '10000000-0000-0000-0000-000000000001'
  ) = 1,
  'student cannot read own profile'
);

select pg_temp.assert_true(
  (
    select count(*)
    from public.profiles
    where id = '10000000-0000-0000-0000-000000000002'
  ) = 0,
  'student can read another student profile'
);

select pg_temp.assert_true(
  (
    select count(*)
    from public.applications
    where id = '50000000-0000-0000-0000-000000000001'
  ) = 1,
  'student cannot read own application'
);

select pg_temp.expect_denied(
  $statement$
    select employer_notes
    from public.applications
    where id = '50000000-0000-0000-0000-000000000001'
  $statement$,
  'student can read employer-only notes'
);

select pg_temp.expect_denied(
  $statement$
    update public.applications
    set status = 'selected'
    where id = '50000000-0000-0000-0000-000000000001'
  $statement$,
  'student can forge a selected application status'
);

select pg_temp.expect_denied(
  $statement$
    insert into public.notifications (
      user_id,
      title,
      message
    )
    values (
      '10000000-0000-0000-0000-000000000001',
      'Forged',
      'Forged notification'
    )
  $statement$,
  'student can forge notifications'
);

select pg_temp.expect_denied(
  $statement$
    insert into public.payment_orders (
      user_id,
      plan_key,
      plan_name,
      role_scope,
      amount,
      currency,
      receipt,
      razorpay_order_id,
      status
    )
    values (
      '10000000-0000-0000-0000-000000000001',
      'forged',
      'Forged',
      'student',
      1,
      'INR',
      'forged-receipt',
      'forged-order',
      'paid'
    )
  $statement$,
  'student can forge payment orders'
);

select pg_temp.expect_denied(
  $statement$
    insert into public.subscriptions (
      user_id,
      plan_id,
      status,
      current_period_end
    )
    select
      '10000000-0000-0000-0000-000000000001',
      p.id,
      'active',
      now() + interval '30 days'
    from public.subscription_plans p
    limit 1
  $statement$,
  'student can forge subscriptions'
);

select pg_temp.expect_denied(
  $statement$
    select public.get_admin_platform_settings()
  $statement$,
  'student can invoke an administrator RPC'
);

select pg_temp.assert_true(
  (
    select count(*)
    from storage.objects
    where bucket_id = 'student-resumes'
      and name = '10000000-0000-0000-0000-000000000001/resume.pdf'
  ) = 1,
  'student cannot read own resume object'
);

reset role;

set local role authenticated;
select set_config(
  'request.jwt.claims',
  '{"sub":"20000000-0000-0000-0000-000000000002","role":"authenticated"}',
  true
);

select pg_temp.assert_true(
  (
    select count(*)
    from public.applications
    where id = '50000000-0000-0000-0000-000000000001'
  ) = 0,
  'unrelated employer can read an application'
);

select pg_temp.assert_true(
  (
    select count(*)
    from storage.objects
    where bucket_id = 'student-resumes'
      and name = '10000000-0000-0000-0000-000000000001/resume.pdf'
  ) = 0,
  'unrelated employer can read a resume'
);

select pg_temp.expect_denied(
  $statement$
    update public.applications
    set status = 'shortlisted'
    where id = '50000000-0000-0000-0000-000000000001'
  $statement$,
  'unrelated employer can update an application'
);

reset role;

set local role authenticated;
select set_config(
  'request.jwt.claims',
  '{"sub":"20000000-0000-0000-0000-000000000001","role":"authenticated"}',
  true
);

select pg_temp.assert_true(
  (
    select count(*)
    from public.applications
    where id = '50000000-0000-0000-0000-000000000001'
  ) = 1,
  'owning employer cannot read an application'
);

select pg_temp.assert_true(
  (
    select count(*)
    from storage.objects
    where bucket_id = 'student-resumes'
      and name = '10000000-0000-0000-0000-000000000001/resume.pdf'
  ) = 1,
  'owning employer cannot read an applicant resume'
);

update public.applications
set status = 'shortlisted'
where id = '50000000-0000-0000-0000-000000000001';

select pg_temp.assert_true(
  (
    select status
    from public.applications
    where id = '50000000-0000-0000-0000-000000000001'
  ) = 'shortlisted',
  'owning employer cannot update application status'
);

select pg_temp.assert_true(
  (
    public.get_application_private_notes(
      '50000000-0000-0000-0000-000000000001'
    ) ->> 'employer_notes'
  ) = 'Private employer note',
  'owning employer cannot read private notes through the secure RPC'
);

reset role;

set local role authenticated;
select set_config(
  'request.jwt.claims',
  '{"sub":"10000000-0000-0000-0000-000000000001","role":"authenticated"}',
  true
);

update public.applications
set status = 'withdrawn'
where id = '50000000-0000-0000-0000-000000000001';

select pg_temp.assert_true(
  (
    select status
    from public.applications
    where id = '50000000-0000-0000-0000-000000000001'
  ) = 'withdrawn',
  'student cannot withdraw an eligible application'
);

reset role;

set local role authenticated;
select set_config(
  'request.jwt.claims',
  '{"sub":"10000000-0000-0000-0000-000000000003","role":"authenticated"}',
  true
);

select pg_temp.expect_denied(
  $statement$
    update public.student_profiles
    set bio = 'Suspended write'
    where user_id = '10000000-0000-0000-0000-000000000003'
  $statement$,
  'suspended student can update a private profile'
);

select pg_temp.expect_denied(
  $statement$
    insert into storage.objects (
      bucket_id,
      name
    )
    values (
      'student-resumes',
      '10000000-0000-0000-0000-000000000003/resume.pdf'
    )
  $statement$,
  'suspended student can upload a resume'
);

reset role;

set local role authenticated;
select set_config(
  'request.jwt.claims',
  '{"sub":"90000000-0000-0000-0000-000000000001","role":"authenticated"}',
  true
);

select pg_temp.assert_true(
  public.get_admin_platform_settings() is not null,
  'administrator cannot invoke an administrator RPC'
);

select pg_temp.assert_true(
  (
    select count(*)
    from public.profiles
    where id in (
      '10000000-0000-0000-0000-000000000001',
      '10000000-0000-0000-0000-000000000002'
    )
  ) = 2,
  'administrator cannot read protected profiles'
);

reset role;

-- ---------------------------------------------------------------------------
-- Additional fixtures for recommendation, career-visibility, ATS review, and
-- application-timeline authorization checks (milestones M16, M17, M13, M12).
-- Employer A owns internship A, so a fresh application from Student B to
-- internship A establishes an employer/applicant relationship.
-- ---------------------------------------------------------------------------

insert into public.applications (
  id,
  internship_id,
  student_id,
  resume_path,
  status
)
values (
  '50000000-0000-0000-0000-000000000002',
  '40000000-0000-0000-0000-000000000001',
  '10000000-0000-0000-0000-000000000002',
  '10000000-0000-0000-0000-000000000002/resume.pdf',
  'applied'
);

insert into public.recommendation_feedback (
  student_id,
  internship_id,
  feedback
)
values (
  '10000000-0000-0000-0000-000000000001',
  '40000000-0000-0000-0000-000000000001',
  'hidden'
);

-- M16: recommendation feedback is strictly owner scoped.
set local role authenticated;
select set_config(
  'request.jwt.claims',
  '{"sub":"10000000-0000-0000-0000-000000000001","role":"authenticated"}',
  true
);

select pg_temp.assert_true(
  (
    select count(*)
    from public.recommendation_feedback
    where student_id = '10000000-0000-0000-0000-000000000001'
  ) = 1,
  'owner student cannot read own recommendation feedback'
);

reset role;
set local role authenticated;
select set_config(
  'request.jwt.claims',
  '{"sub":"10000000-0000-0000-0000-000000000002","role":"authenticated"}',
  true
);

select pg_temp.assert_true(
  (
    select count(*)
    from public.recommendation_feedback
    where student_id = '10000000-0000-0000-0000-000000000001'
  ) = 0,
  'student can read another student recommendation feedback'
);

select pg_temp.expect_denied(
  $statement$
    insert into public.recommendation_feedback (
      student_id,
      internship_id,
      feedback
    )
    values (
      '10000000-0000-0000-0000-000000000001',
      '40000000-0000-0000-0000-000000000002',
      'hidden'
    )
  $statement$,
  'student can forge recommendation feedback for another student'
);

-- M13: private candidate reviews are employer-owner only.
reset role;
set local role authenticated;
select set_config(
  'request.jwt.claims',
  '{"sub":"20000000-0000-0000-0000-000000000001","role":"authenticated"}',
  true
);

select public.set_application_review(
  '50000000-0000-0000-0000-000000000002',
  5,
  array['Strong communicator'],
  'Private internal note'
);

select pg_temp.assert_true(
  (
    select count(*)
    from public.application_reviews
    where application_id = '50000000-0000-0000-0000-000000000002'
  ) = 1,
  'owning employer cannot read a review it created'
);

reset role;
set local role authenticated;
select set_config(
  'request.jwt.claims',
  '{"sub":"20000000-0000-0000-0000-000000000002","role":"authenticated"}',
  true
);

select pg_temp.assert_true(
  (
    select count(*)
    from public.application_reviews
    where application_id = '50000000-0000-0000-0000-000000000002'
  ) = 0,
  'unrelated employer can read a private review'
);

select pg_temp.expect_denied(
  $statement$
    select public.set_application_review(
      '50000000-0000-0000-0000-000000000002',
      1,
      '{}'::text[],
      'unauthorized note'
    )
  $statement$,
  'unrelated employer can write a private review'
);

select pg_temp.assert_true(
  public.bulk_update_application_status(
    array['50000000-0000-0000-0000-000000000002']::uuid[],
    'shortlisted'
  ) = 0,
  'unrelated employer can bulk update applications it does not own'
);

-- Applicant must never read the private review, but may read own timeline.
reset role;
set local role authenticated;
select set_config(
  'request.jwt.claims',
  '{"sub":"10000000-0000-0000-0000-000000000002","role":"authenticated"}',
  true
);

select pg_temp.assert_true(
  (
    select count(*)
    from public.application_reviews
    where application_id = '50000000-0000-0000-0000-000000000002'
  ) = 0,
  'applicant can read the employer private review'
);

select pg_temp.assert_true(
  (
    select count(*)
    from public.application_events
    where application_id = '50000000-0000-0000-0000-000000000002'
  ) >= 1,
  'applicant cannot read own application timeline'
);

-- Owning employer can bulk move its own applications.
reset role;
set local role authenticated;
select set_config(
  'request.jwt.claims',
  '{"sub":"20000000-0000-0000-0000-000000000001","role":"authenticated"}',
  true
);

select pg_temp.assert_true(
  public.bulk_update_application_status(
    array['50000000-0000-0000-0000-000000000002']::uuid[],
    'shortlisted'
  ) = 1,
  'owning employer cannot bulk update its own applications'
);

select pg_temp.assert_true(
  (
    select status
    from public.applications
    where id = '50000000-0000-0000-0000-000000000002'
  ) = 'shortlisted',
  'bulk update did not change application status'
);

-- Unrelated employer cannot read another employer's application timeline.
reset role;
set local role authenticated;
select set_config(
  'request.jwt.claims',
  '{"sub":"20000000-0000-0000-0000-000000000002","role":"authenticated"}',
  true
);

select pg_temp.assert_true(
  (
    select count(*)
    from public.application_events
    where application_id = '50000000-0000-0000-0000-000000000002'
  ) = 0,
  'unrelated employer can read another employer application timeline'
);

-- M12: withdrawn applications cannot be reopened except by an administrator.
reset role;
set local role authenticated;
select set_config(
  'request.jwt.claims',
  '{"sub":"10000000-0000-0000-0000-000000000002","role":"authenticated"}',
  true
);

update public.applications
set status = 'withdrawn'
where id = '50000000-0000-0000-0000-000000000002';

select pg_temp.assert_true(
  (
    select status
    from public.applications
    where id = '50000000-0000-0000-0000-000000000002'
  ) = 'withdrawn',
  'student cannot withdraw own shortlisted application'
);

reset role;
set local role authenticated;
select set_config(
  'request.jwt.claims',
  '{"sub":"20000000-0000-0000-0000-000000000001","role":"authenticated"}',
  true
);

select pg_temp.expect_denied(
  $statement$
    update public.applications
    set status = 'shortlisted'
    where id = '50000000-0000-0000-0000-000000000002'
  $statement$,
  'employer can reopen a withdrawn application'
);

reset role;
set local role authenticated;
select set_config(
  'request.jwt.claims',
  '{"sub":"90000000-0000-0000-0000-000000000001","role":"authenticated"}',
  true
);

update public.applications
set status = 'under_review'
where id = '50000000-0000-0000-0000-000000000002';

select pg_temp.assert_true(
  (
    select status
    from public.applications
    where id = '50000000-0000-0000-0000-000000000002'
  ) = 'under_review',
  'administrator cannot reopen a withdrawn application'
);

-- M17: extended career profile respects student visibility.
reset role;
set local role authenticated;
select set_config(
  'request.jwt.claims',
  '{"sub":"10000000-0000-0000-0000-000000000002","role":"authenticated"}',
  true
);

select public.update_student_career_profile(
  '{"profile_visibility":"private","projects":[{"title":"Secret project"}]}'::jsonb
);

reset role;
set local role authenticated;
select set_config(
  'request.jwt.claims',
  '{"sub":"20000000-0000-0000-0000-000000000001","role":"authenticated"}',
  true
);

select pg_temp.assert_true(
  (
    public.get_applicant_career_profile(
      '10000000-0000-0000-0000-000000000002'
    ) ->> 'shared'
  ) = 'false',
  'private career profile is shared with an employer'
);

reset role;
set local role authenticated;
select set_config(
  'request.jwt.claims',
  '{"sub":"10000000-0000-0000-0000-000000000002","role":"authenticated"}',
  true
);

select public.update_student_career_profile(
  '{"profile_visibility":"employers","projects":[{"title":"Shared project"}]}'::jsonb
);

reset role;
set local role authenticated;
select set_config(
  'request.jwt.claims',
  '{"sub":"20000000-0000-0000-0000-000000000001","role":"authenticated"}',
  true
);

select pg_temp.assert_true(
  (
    public.get_applicant_career_profile(
      '10000000-0000-0000-0000-000000000002'
    ) ->> 'shared'
  ) = 'true',
  'employers-visible career profile is hidden from a related employer'
);

reset role;
set local role authenticated;
select set_config(
  'request.jwt.claims',
  '{"sub":"20000000-0000-0000-0000-000000000002","role":"authenticated"}',
  true
);

select pg_temp.expect_denied(
  $statement$
    select public.get_applicant_career_profile(
      '10000000-0000-0000-0000-000000000002'
    )
  $statement$,
  'unrelated employer can read a candidate career profile'
);

-- ---------------------------------------------------------------------------
-- Storage access matrix. Public buckets (avatars, company assets) are world
-- readable; private resumes are owner/admin/related-employer only; writes are
-- constrained to the owner's path prefix and role.
-- ---------------------------------------------------------------------------

-- Public buckets are readable by anonymous visitors; private resumes are not.
reset role;
set local role anon;
select set_config(
  'request.jwt.claims',
  '{"role":"anon"}',
  true
);

select pg_temp.assert_true(
  (
    select count(*)
    from storage.objects
    where bucket_id = 'student-avatars'
      and name = '10000000-0000-0000-0000-000000000001/avatar.png'
  ) = 1,
  'anonymous visitor cannot read a public avatar'
);

select pg_temp.assert_true(
  (
    select count(*)
    from storage.objects
    where bucket_id = 'student-resumes'
      and name = '10000000-0000-0000-0000-000000000001/resume.pdf'
  ) = 0,
  'anonymous visitor can read a private resume'
);

-- Student owns their own avatar and resume paths.
reset role;
set local role authenticated;
select set_config(
  'request.jwt.claims',
  '{"sub":"10000000-0000-0000-0000-000000000001","role":"authenticated"}',
  true
);

insert into storage.objects (bucket_id, name)
values (
  'student-resumes',
  '10000000-0000-0000-0000-000000000001/resume-v2.pdf'
);

insert into storage.objects (bucket_id, name)
values (
  'student-avatars',
  '10000000-0000-0000-0000-000000000001/avatar-v2.png'
);

select pg_temp.assert_true(
  (
    select count(*)
    from storage.objects
    where name = '10000000-0000-0000-0000-000000000001/resume-v2.pdf'
  ) = 1,
  'student cannot upload to their own resume path'
);

-- Another student cannot write to the first student's paths.
reset role;
set local role authenticated;
select set_config(
  'request.jwt.claims',
  '{"sub":"10000000-0000-0000-0000-000000000002","role":"authenticated"}',
  true
);

select pg_temp.expect_denied(
  $statement$
    insert into storage.objects (bucket_id, name)
    values (
      'student-resumes',
      '10000000-0000-0000-0000-000000000001/intruder.pdf'
    )
  $statement$,
  'a student can write to another student resume path'
);

select pg_temp.expect_denied(
  $statement$
    insert into storage.objects (bucket_id, name)
    values (
      'student-avatars',
      '10000000-0000-0000-0000-000000000001/intruder.png'
    )
  $statement$,
  'a student can write to another student avatar path'
);

-- An employer (non-student) cannot upload a student avatar.
reset role;
set local role authenticated;
select set_config(
  'request.jwt.claims',
  '{"sub":"20000000-0000-0000-0000-000000000001","role":"authenticated"}',
  true
);

select pg_temp.expect_denied(
  $statement$
    insert into storage.objects (bucket_id, name)
    values (
      'student-avatars',
      '20000000-0000-0000-0000-000000000001/avatar.png'
    )
  $statement$,
  'an employer can upload a student avatar'
);

-- The company owner can upload a company asset under their own prefix.
insert into storage.objects (bucket_id, name)
values (
  'company-assets',
  '20000000-0000-0000-0000-000000000001/logo.png'
);

select pg_temp.assert_true(
  (
    select count(*)
    from storage.objects
    where bucket_id = 'company-assets'
      and name = '20000000-0000-0000-0000-000000000001/logo.png'
  ) = 1,
  'company owner cannot upload a company asset'
);

-- Another employer cannot write to the first company's asset path.
reset role;
set local role authenticated;
select set_config(
  'request.jwt.claims',
  '{"sub":"20000000-0000-0000-0000-000000000002","role":"authenticated"}',
  true
);

select pg_temp.expect_denied(
  $statement$
    insert into storage.objects (bucket_id, name)
    values (
      'company-assets',
      '20000000-0000-0000-0000-000000000001/intruder.png'
    )
  $statement$,
  'an employer can write to another company asset path'
);

-- Company assets are publicly readable.
reset role;
set local role anon;
select set_config(
  'request.jwt.claims',
  '{"role":"anon"}',
  true
);

select pg_temp.assert_true(
  (
    select count(*)
    from storage.objects
    where bucket_id = 'company-assets'
      and name = '20000000-0000-0000-0000-000000000001/logo.png'
  ) = 1,
  'anonymous visitor cannot read a public company asset'
);

-- M14: company verification is owner-submitted and admin-reviewed.
reset role;
set local role authenticated;
select set_config(
  'request.jwt.claims',
  '{"sub":"20000000-0000-0000-0000-000000000001","role":"authenticated"}',
  true
);

-- Owning employer submits a verification request for their own company.
select public.submit_company_verification(
  '30000000-0000-0000-0000-000000000001',
  'verified',
  '[{"type":"gst_certificate","path":"20000000-0000-0000-0000-000000000001/gst/doc.pdf","name":"gst.pdf"}]'::jsonb,
  'Please verify our company.'
);

select pg_temp.assert_true(
  (
    select count(*)
    from public.company_verification_requests
    where company_id = '30000000-0000-0000-0000-000000000001'
  ) = 1,
  'owning employer cannot read own verification request'
);

-- Owning employer can store a verification document under their own prefix.
insert into storage.objects (bucket_id, name)
values (
  'verification-documents',
  '20000000-0000-0000-0000-000000000001/gst/doc.pdf'
);

select pg_temp.assert_true(
  (
    select count(*)
    from storage.objects
    where bucket_id = 'verification-documents'
      and name = '20000000-0000-0000-0000-000000000001/gst/doc.pdf'
  ) = 1,
  'employer cannot read own verification document'
);

-- Unrelated employer cannot submit for, read, or review that company.
reset role;
set local role authenticated;
select set_config(
  'request.jwt.claims',
  '{"sub":"20000000-0000-0000-0000-000000000002","role":"authenticated"}',
  true
);

select pg_temp.expect_denied(
  $statement$
    select public.submit_company_verification(
      '30000000-0000-0000-0000-000000000001',
      'basic',
      '[]'::jsonb,
      null
    )
  $statement$,
  'unrelated employer can submit verification for a company they do not own'
);

select pg_temp.assert_true(
  (
    select count(*)
    from public.company_verification_requests
    where company_id = '30000000-0000-0000-0000-000000000001'
  ) = 0,
  'unrelated employer can read another company verification request'
);

select pg_temp.assert_true(
  (
    select count(*)
    from storage.objects
    where bucket_id = 'verification-documents'
      and name = '20000000-0000-0000-0000-000000000001/gst/doc.pdf'
  ) = 0,
  'unrelated employer can read another employer verification document'
);

select pg_temp.expect_denied(
  $statement$
    select public.review_company_verification(
      gen_random_uuid(),
      'approve',
      'verified',
      'unauthorized'
    )
  $statement$,
  'non-admin can review a verification request'
);

-- Administrator approves and the company verification level is set.
reset role;
set local role authenticated;
select set_config(
  'request.jwt.claims',
  '{"sub":"90000000-0000-0000-0000-000000000001","role":"authenticated"}',
  true
);

select public.review_company_verification(
  (
    select id
    from public.company_verification_requests
    where company_id = '30000000-0000-0000-0000-000000000001'
    order by created_at desc
    limit 1
  ),
  'approve',
  'verified',
  'Documents confirmed.'
);

select pg_temp.assert_true(
  (
    select verification_level
    from public.companies
    where id = '30000000-0000-0000-0000-000000000001'
  ) = 'verified',
  'admin approval did not set the company verification level'
);

select pg_temp.assert_true(
  (
    select count(*)
    from storage.objects
    where bucket_id = 'verification-documents'
      and name = '20000000-0000-0000-0000-000000000001/gst/doc.pdf'
  ) = 1,
  'administrator cannot read a verification document'
);

reset role;

rollback;

select 'Authorization behavior verification passed.' as result;
