-- Student career profile: richer structured sections plus a visibility
-- control. Run this after the core schema and RLS migrations.
--
-- Core application-review fields (name, college, degree, bio, skills, resume)
-- remain readable by employers who have a real application relationship, so
-- applicant review is never broken. The visibility control governs the new
-- extended career sections, which are only exposed to employers through the
-- security-definer get_applicant_career_profile RPC below.

alter table public.student_profiles
  add column if not exists projects jsonb not null default '[]'::jsonb,
  add column if not exists experience jsonb not null default '[]'::jsonb,
  add column if not exists certifications jsonb not null default '[]'::jsonb,
  add column if not exists achievements jsonb not null default '[]'::jsonb,
  add column if not exists languages jsonb not null default '[]'::jsonb,
  add column if not exists career_interests text[] not null default '{}',
  add column if not exists profile_visibility text not null default 'employers';

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'student_profiles_profile_visibility_check'
  ) then
    alter table public.student_profiles
      add constraint student_profiles_profile_visibility_check
      check (
        profile_visibility in (
          'public',
          'employers',
          'private'
        )
      );
  end if;
end;
$$;

-- Coerces a jsonb value into an array of objects, capping the number of
-- entries to protect against oversized payloads.
create or replace function public.jsonb_object_array(
  value jsonb,
  max_items integer default 25
)
returns jsonb
language plpgsql
immutable
set search_path = ''
as $$
declare
  result jsonb := '[]'::jsonb;
  element jsonb;
  count integer := 0;
begin
  if value is null or jsonb_typeof(value) <> 'array' then
    return '[]'::jsonb;
  end if;

  for element in
    select * from jsonb_array_elements(value)
  loop
    exit when count >= greatest(max_items, 0);

    if jsonb_typeof(element) = 'object' then
      result := result || jsonb_build_array(element);
      count := count + 1;
    end if;
  end loop;

  return result;
end;
$$;

-- Student writes their own career profile and visibility preference.
create or replace function public.update_student_career_profile(
  profile_data jsonb
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  clean_visibility text := coalesce(
    nullif(trim(profile_data->>'profile_visibility'), ''),
    'employers'
  );
begin
  if not public.current_user_is_student() then
    raise exception 'Student access is required.';
  end if;

  if clean_visibility not in (
    'public',
    'employers',
    'private'
  ) then
    raise exception 'Invalid profile visibility.';
  end if;

  insert into public.student_profiles (
    user_id,
    projects,
    experience,
    certifications,
    achievements,
    languages,
    career_interests,
    profile_visibility
  )
  values (
    auth.uid(),
    public.jsonb_object_array(profile_data->'projects'),
    public.jsonb_object_array(profile_data->'experience'),
    public.jsonb_object_array(profile_data->'certifications'),
    public.jsonb_object_array(profile_data->'achievements'),
    public.jsonb_object_array(profile_data->'languages'),
    public.to_text_array(profile_data->'career_interests'),
    clean_visibility
  )
  on conflict (user_id) do update
  set
    projects = excluded.projects,
    experience = excluded.experience,
    certifications = excluded.certifications,
    achievements = excluded.achievements,
    languages = excluded.languages,
    career_interests = excluded.career_interests,
    profile_visibility = excluded.profile_visibility,
    updated_at = now();
end;
$$;

-- Employer (or admin) reads a student's extended career profile.
-- Enforced: the caller must be an admin, or an employer who has received an
-- application from this student to one of their own internships, and the
-- student must not have set their profile to private.
create or replace function public.get_applicant_career_profile(
  p_student_id uuid
)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  is_admin boolean := public.current_user_is_admin();
  has_relationship boolean;
  student_row public.student_profiles;
begin
  if p_student_id is null then
    return null;
  end if;

  has_relationship := exists (
    select 1
    from public.applications a
    join public.internships i on i.id = a.internship_id
    where a.student_id = p_student_id
      and i.employer_id = auth.uid()
  );

  if not is_admin and not has_relationship then
    raise exception 'You are not authorized to view this profile.';
  end if;

  select *
  into student_row
  from public.student_profiles
  where user_id = p_student_id;

  if student_row.user_id is null then
    return null;
  end if;

  -- A private profile shares no extended career data with employers.
  if not is_admin
    and student_row.profile_visibility = 'private'
  then
    return jsonb_build_object(
      'visibility', 'private',
      'shared', false
    );
  end if;

  return jsonb_build_object(
    'visibility', student_row.profile_visibility,
    'shared', true,
    'projects', student_row.projects,
    'experience', student_row.experience,
    'certifications', student_row.certifications,
    'achievements', student_row.achievements,
    'languages', student_row.languages,
    'career_interests', to_jsonb(student_row.career_interests)
  );
end;
$$;

revoke all on function public.update_student_career_profile(jsonb) from public;
revoke all on function public.get_applicant_career_profile(uuid) from public;

grant execute on function public.update_student_career_profile(jsonb) to authenticated;
grant execute on function public.get_applicant_career_profile(uuid) to authenticated;
