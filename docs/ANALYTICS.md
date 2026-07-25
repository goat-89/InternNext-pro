# Product Analytics

Privacy-first, consent-gated product analytics for funnel measurement.

## Principles

- **Consent required.** No event is recorded until the visitor accepts analytics
  in the consent banner. Consent is stored in `localStorage`
  (`inx_analytics_consent`) and can be `granted`, `denied`, or `unset`.
- **No sensitive data, ever.** Passwords, OTPs, tokens, emails, phone numbers,
  names, addresses, resumes/documents, GST/PAN, and free text are stripped by
  key pattern — twice. Once on the client (`sanitizeEventProps`) and again
  server-side in `record_analytics_event` (`sanitize_analytics_props`).
- **Only catalogued events.** Any event name not in the catalog is dropped on
  the client and ignored by the RPC.
- **Aggregate-only exposure.** Raw events are readable by administrators only
  (RLS). The admin screen shows aggregated counts, never individual rows.
- **Analytics never breaks a flow.** `trackEvent` swallows all errors.

## Event catalog

| Event | When | Example safe props |
| --- | --- | --- |
| `signup_started` | Signup form opened | `role` |
| `signup_completed` | Account created | `role` |
| `onboarding_completed` | Onboarding finished | `role` |
| `internship_search` | Search results loaded | `results`, `page` |
| `internship_viewed` | Internship detail opened | `category` |
| `application_started` | Apply started | `category` |
| `application_submitted` | Application submitted | `category`, `work_mode` |
| `application_withdrawn` | Application withdrawn | — |
| `checkout_started` | Checkout opened | `plan_key` |
| `payment_succeeded` | Payment verified | `plan_key` |
| `payment_failed` | Payment failed | `plan_key` |
| `resume_exported` | Resume exported to PDF | — |

Property values may only be strings (≤120 chars), finite numbers, or booleans.
At most 20 keys per event. Objects, arrays, and null are dropped.

## Storage

`public.analytics_events(id, event_name, user_id, user_role, session_id,
properties jsonb, occurred_at)`.

- RLS: `select` for administrators only. No client can read raw events.
- Writes only through `public.record_analytics_event(...)` (security definer,
  granted to `anon` and `authenticated`).
- `session_id` is a random client id (`inx_analytics_session`), not tied to any
  personal identifier.

## Admin

`/admin/analytics` shows funnel counts via `get_analytics_funnel(days)`
(administrator only). Counts include distinct users per event.

## Retention

Events are retained for **180 days** by default. Run
`cleanup_analytics_events(days)` (administrator only) from the admin analytics
screen, or schedule it alongside the other retention jobs. The window is clamped
to 30–3650 days server-side.

## Adding an event

1. Add the name to `ANALYTICS_EVENTS` in `src/lib/analyticsRules.js` **and** to
   the `in (...)` list in `record_analytics_event`.
2. Call `trackEvent('name', { safeProps }, { role })` at the point of interest.
3. Add a label to `EVENT_LABELS` in `src/pages/AdminAnalytics.jsx`.
