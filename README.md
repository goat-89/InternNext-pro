# InternNext Pro

InternNext Pro is a Vite + React + Supabase internship platform for students, employers, and administrators.

## Stack

- React + Vite
- React Router
- Supabase Auth
- Supabase PostgreSQL with RLS
- Supabase Storage
- Supabase Edge Functions
- Razorpay Checkout through server-side order creation and verification
- Tailwind CSS
- React Hook Form
- Zod

## Run

```bash
npm install
npm run dev
```

## Build

```bash
npm run build
```

## Supabase

Database schema, RLS policies, storage policies, RPCs, and payment/support migrations are kept in `supabase/migrations`.

Edge Functions are kept in `supabase/functions`.

Notification worker scheduling is documented in
`docs/NOTIFICATION_WORKER_SCHEDULE.md`.

Required browser environment variable names:

- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_ANON_KEY`

Do not place service-role keys, Razorpay key secrets, or webhook secrets in frontend environment variables.

## Razorpay

Razorpay integration uses Supabase Edge Functions for:

- creating orders
- verifying Checkout signatures
- processing signed webhooks

Required Supabase Function secret names:

- `RAZORPAY_KEY_ID`
- `RAZORPAY_KEY_SECRET`
- `RAZORPAY_WEBHOOK_SECRET`
- `SUPABASE_URL`
- `SUPABASE_SERVICE_ROLE_KEY`

## Notification worker

Notification delivery uses the
`notification-delivery-worker` Edge Function.

Required Supabase Function secret names:

- `SUPABASE_URL`
- `SUPABASE_SERVICE_ROLE_KEY`
- `NOTIFICATION_WORKER_SECRET`
- `RESEND_API_KEY` when email delivery is enabled
- `NOTIFICATION_EMAIL_FROM` when email delivery is enabled
- `PUBLIC_SITE_URL` or `SITE_URL` or `APP_BASE_URL`

The database schedule uses Supabase Vault secret names:

- `notification_worker_project_url`
- `notification_worker_publishable_key`
- `notification_worker_secret`

## Notes

- Do not commit `.env` files.
- Keep Row Level Security enabled.
- Use `src/lib/supabase.js` as the shared frontend Supabase client.
- Run `npm run build` after implementation changes.
