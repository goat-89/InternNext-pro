# Supabase Authorization Verification

This package verifies database authorization independently of React route
guards. Run the catalog test in any environment. Run the behavior test only in
a dedicated development or staging Supabase project.

## Files

- `supabase/tests/authorization_catalog_verification.sql`
- `supabase/tests/authorization_behavior_verification.sql`
- `supabase/migrations/202606270001_authorization_verification_hardening.sql`
- `scripts/rls-verify.mjs` (automated runner)

## Automated Runner

The two SQL files can be executed automatically against a target database with
the bundled runner. This is the repeatable regression path for CI or a local
Supabase; the manual SQL Editor steps below remain valid for staging or
production.

```bash
# Local Supabase (default connection string is the local db):
npx supabase start
npm run test:rls

# Any other database (behavior test must be a disposable/staging db only):
DATABASE_URL=postgresql://user:pass@host:5432/db npm run test:rls

# Read-only catalog check only (safe anywhere, including production):
DATABASE_URL=... npm run test:rls:catalog
```

The runner exits non-zero if any assertion fails. The behavior test seeds
synthetic users and rows inside a transaction and always rolls back, so it must
never be pointed at production.

### Local Supabase note

Hosted Supabase applies migrations as `supabase_admin`, whose default
privileges grant base table DML to `anon`, `authenticated`, and `service_role`
(with RLS providing the real security). The local CLI applies migrations as
`postgres`, whose default privileges do not, so on a fresh local database the
API roles lack `SELECT`/`INSERT`/... on tables that rely on that baseline and
the behavior test fails with `permission denied for table ...`. This is a local
parity gap, not a schema defect.

To reproduce the hosted baseline for a local run, add a throwaway first
migration before resetting, then remove it afterward:

```sql
-- supabase/migrations/00000000000001_local_test_grants.sql  (do NOT commit)
alter default privileges for role postgres in schema public
  grant all on tables to anon, authenticated, service_role;
alter default privileges for role postgres in schema public
  grant all on sequences to anon, authenticated, service_role;
alter default privileges for role postgres in schema public
  grant all on functions to anon, authenticated, service_role;
```

```bash
npx supabase db reset   # re-applies migrations; per-table revokes still layer on top
npm run test:rls
rm supabase/migrations/00000000000001_local_test_grants.sql
```

The per-table `revoke`/`grant` statements in the real migrations still produce
the intended restricted grants on top of this baseline, so the catalog checks
(private notes, payment/subscription write denial, etc.) continue to pass —
confirming the baseline mirrors production rather than masking issues. Running
against a dedicated hosted staging branch needs no such step.

The suite covers the core authorization boundaries plus the milestone
additions: recommendation-feedback ownership (M16), student career-profile
visibility enforcement (M17), private candidate reviews / bulk status updates /
append-only application events (M13), and the withdrawn-application reopen guard
(M12).

## Required Order

1. Back up the target database.
2. Apply all repository migrations through
   `202606270001_authorization_verification_hardening.sql`.
3. Run the catalog verification.
4. In staging only, run the behavior verification.
5. Confirm the final result and inspect Supabase logs for unexpected errors.

Open each SQL file locally and execute its SQL contents in the Supabase SQL
Editor. Do not paste a filename or CLI command into the SQL Editor.

## Catalog Verification

The catalog verifier is read-only. It checks:

- RLS is enabled on core, support, payment, subscription, and notification tables.
- Required ownership and administrator policies exist.
- Required Storage buckets exist.
- `authenticated` cannot directly select `applications.employer_notes`.
- Browser clients cannot write payment orders or subscriptions.

Success emits:

```text
Authorization catalog verification passed.
```

## Behavior Verification

The behavior verifier creates synthetic auth users, companies, internships,
applications, and Storage metadata inside a transaction. It impersonates:

- `anon`
- two unrelated students
- two unrelated employers
- a suspended student
- an administrator

It verifies public visibility, private profile isolation, application ownership,
private employer notes, valid withdrawal behavior, employer applicant access,
resume authorization, administrator RPC denial, record-forging denial, and
suspended-account denial.

The script ends with `rollback`, so fixtures are not retained. If any assertion
fails, the transaction aborts; run `rollback;` once before retrying.

Success returns:

```text
Authorization behavior verification passed.
```

## Security Rules Added

- Application private notes require an authorized secure RPC.
- Students may only withdraw eligible applications.
- Employers may update only applications belonging to their internships.
- Student-submitted application fields cannot be overwritten by employers.
- Suspended owners cannot update protected profile, company, internship,
  application, notification, saved-internship, or Storage rows.
- Administrator and service operations retain their required access.

## Rollback

Do not remove the hardening migration after production use. If it causes a
workflow regression, stop the affected write path and deploy a reviewed forward
migration that restores only the required permission. Never disable RLS as a
rollback.
