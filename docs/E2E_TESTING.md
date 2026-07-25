# InternNext Pro End-to-End Testing

The Playwright smoke suite verifies public routes, authentication surfaces,
protected-route behavior, role separation, administrator health access, billing
access, and responsive layout.

## Install Browser

Install the Chromium runtime once:

```text
npx playwright install chromium
```

## Safe Default Run

Without staging credentials, public, route-guard, and responsive tests run while
authenticated tests are skipped:

```text
npm run test:e2e
```

The configuration starts the local Vite server automatically unless
`E2E_BASE_URL` is provided.

## Staging Variables

Configure these only in the local shell or CI secret store:

- `E2E_BASE_URL`
- `E2E_STUDENT_EMAIL`
- `E2E_STUDENT_PASSWORD`
- `E2E_EMPLOYER_EMAIL`
- `E2E_EMPLOYER_PASSWORD`
- `E2E_ADMIN_EMAIL`
- `E2E_ADMIN_PASSWORD`

Use synthetic staging accounts. Never use personal accounts, production
credentials, or production data.

## Safety

- The suite does not submit Razorpay checkout.
- Billing checks are read-only.
- Each test receives an isolated browser context.
- Automatic traces and videos are disabled because they can retain credentials.
- Failure screenshots mask all inputs and textareas.
- Reports, results, and browser session paths are gitignored.

## CI

Run these commands in order:

```text
npm ci
npx playwright install --with-deps chromium
npm run test -- --run
npm run build
npm run test:e2e
```

Keep staging secrets in the CI provider's encrypted secret store. Restrict job
logs and artifacts to authorized maintainers.

## Local mutation runs (disposable fixtures)

The mutation specs (`student-apply.spec.js`, `employer-review.spec.js`) and the
role/billing specs can run against a local Supabase using seeded, disposable
fixtures instead of staging credentials.

```bash
npx supabase start        # once, brings up the local stack
npm run test:e2e:local    # seeds fixtures, then runs the suite
```

How it works:

- `E2E_LOCAL=1` (set by the script) makes `e2e/support/auth.js` use the seeded
  credentials from `e2e/support/seed.mjs` instead of `E2E_*` env vars.
- Playwright `globalSetup` (`e2e/support/globalSetup.mjs`) provisions a
  student, a second pre-applied student, an employer, an admin, an approved
  company, and an approved internship via the service-role key. It is
  idempotent — existing seed users are deleted first (cascading their data).
- The dev server is started fresh, bound to the local Supabase URL/anon key, so
  a run can never accidentally hit another environment.
- Seed only: `npm run e2e:seed`.

The seed writes and deletes real auth users, so it must only target a local or
dedicated disposable database — never production.
