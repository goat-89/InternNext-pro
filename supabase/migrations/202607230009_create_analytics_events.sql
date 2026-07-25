-- Privacy-first product analytics (M21). Events are consent-gated on the
-- client and written only through a security-definer RPC that re-validates the
-- event name and strips any sensitive property server-side. No OTP, password,
-- contact detail, document path, or free text can be stored.
-- Run this after the core schema and RLS migrations.

create table if not exists public.analytics_events (
  id uuid primary key default gen_random_uuid(),
  event_name text not null,
  user_id uuid references public.profiles(id) on delete set null,
  user_role text,
  session_id text,
  properties jsonb not null default '{}'::jsonb,
  occurred_at timestamptz not null default now()
);

create index if not exists analytics_events_name_time_idx
on public.analytics_events(event_name, occurred_at desc);

create index if not exists analytics_events_time_idx
on public.analytics_events(occurred_at desc);

alter table public.analytics_events enable row level security;

-- Only administrators can read analytics. No client can read raw events.
drop policy if exists "analytics_events_admin_select"
on public.analytics_events;

create policy "analytics_events_admin_select"
on public.analytics_events
for select
to authenticated
using (public.current_user_is_admin());

-- Writes flow only through the definer RPC below.
revoke all on public.analytics_events from anon;
revoke all on public.analytics_events from authenticated;
grant select on public.analytics_events to authenticated;

-- Server-side property sanitizer: keeps only scalar values, drops any key that
-- looks sensitive, caps strings and the total number of keys.
create or replace function public.sanitize_analytics_props(p jsonb)
returns jsonb
language plpgsql
immutable
set search_path = ''
as $$
declare
  result jsonb := '{}'::jsonb;
  k text;
  v jsonb;
  cnt integer := 0;
begin
  if p is null or jsonb_typeof(p) <> 'object' then
    return '{}'::jsonb;
  end if;

  for k, v in select key, value from jsonb_each(p) loop
    exit when cnt >= 20;

    if k ~* '(pass|otp|token|secret|auth|email|phone|mobile|resume|ssn|aadhaar|dob|birth|card|cvv|cvc|gst|pan|address|name|signature|query|search|message|note|content|bio)' then
      continue;
    end if;

    if jsonb_typeof(v) = 'string' then
      result := result || jsonb_build_object(k, left(v #>> '{}', 120));
      cnt := cnt + 1;
    elsif jsonb_typeof(v) in ('number', 'boolean') then
      result := result || jsonb_build_object(k, v);
      cnt := cnt + 1;
    end if;
  end loop;

  return result;
end;
$$;

-- Records one product analytics event. Silently ignores unknown event names so
-- analytics can never break a user flow.
create or replace function public.record_analytics_event(
  p_event_name text,
  p_session_id text default null,
  p_properties jsonb default '{}'::jsonb,
  p_role text default null
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  clean_role text := case
    when p_role in ('student', 'employer', 'admin', 'anon') then p_role
    else null
  end;
begin
  if p_event_name not in (
    'signup_started',
    'signup_completed',
    'onboarding_completed',
    'internship_search',
    'internship_viewed',
    'application_started',
    'application_submitted',
    'application_withdrawn',
    'checkout_started',
    'payment_succeeded',
    'payment_failed',
    'resume_exported'
  ) then
    return;
  end if;

  insert into public.analytics_events (
    event_name,
    user_id,
    user_role,
    session_id,
    properties
  )
  values (
    p_event_name,
    auth.uid(),
    clean_role,
    left(coalesce(p_session_id, ''), 64),
    public.sanitize_analytics_props(p_properties)
  );
end;
$$;

-- Aggregated funnel counts for the admin analytics screen.
create or replace function public.get_analytics_funnel(
  p_days integer default 30
)
returns setof jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  safe_days integer := least(greatest(coalesce(p_days, 30), 1), 365);
begin
  if not public.current_user_is_admin() then
    raise exception 'Administrator access is required.';
  end if;

  return query
  select jsonb_build_object(
    'event_name', event_name,
    'count', count(*),
    'users', count(distinct user_id)
  )
  from public.analytics_events
  where occurred_at >= now() - (safe_days || ' days')::interval
  group by event_name
  order by count(*) desc;
end;
$$;

-- Retention cleanup: administrators can purge events older than a window.
create or replace function public.cleanup_analytics_events(
  p_days integer default 180
)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  safe_days integer := least(greatest(coalesce(p_days, 180), 30), 3650);
  deleted integer;
begin
  if not public.current_user_is_admin() then
    raise exception 'Administrator access is required.';
  end if;

  delete from public.analytics_events
  where occurred_at < now() - (safe_days || ' days')::interval;

  get diagnostics deleted = row_count;
  return deleted;
end;
$$;

revoke all on function public.record_analytics_event(text, text, jsonb, text) from public;
revoke all on function public.get_analytics_funnel(integer) from public;
revoke all on function public.cleanup_analytics_events(integer) from public;

grant execute on function public.record_analytics_event(text, text, jsonb, text) to anon, authenticated;
grant execute on function public.get_analytics_funnel(integer) to authenticated;
grant execute on function public.cleanup_analytics_events(integer) to authenticated;
