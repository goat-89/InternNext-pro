-- Application timeline foundation. Run this after the application_reviews /
-- application_events migration (202607230003).
--
-- Adds the opening timeline entry when an application is created, and guards
-- the append-only history so a withdrawn application cannot be casually
-- reopened by an employer. Status-change events are already recorded by the
-- applications_log_status_change trigger.

-- Records the first timeline entry: the application was submitted.
create or replace function public.log_application_submitted()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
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
    'application_submitted',
    null,
    new.status
  );

  return new;
end;
$$;

drop trigger if exists applications_log_submitted
on public.applications;

create trigger applications_log_submitted
after insert
on public.applications
for each row
execute function public.log_application_submitted();

-- Prevents a withdrawn application from being reopened by anyone other than an
-- administrator. Withdrawal is a student-terminal action; protecting it keeps
-- the recorded lifecycle from being overwritten.
create or replace function public.guard_application_status_transition()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if old.status = 'withdrawn'
    and new.status is distinct from old.status
    and not public.current_user_is_admin()
  then
    raise exception 'A withdrawn application cannot be reopened.';
  end if;

  return new;
end;
$$;

drop trigger if exists applications_guard_status_transition
on public.applications;

create trigger applications_guard_status_transition
before update of status
on public.applications
for each row
execute function public.guard_application_status_transition();
