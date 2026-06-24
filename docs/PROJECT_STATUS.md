# InternNext Pro Project Status

## Project Architecture

InternNext Pro is a Vite + React + Supabase internship management platform with role-separated student, employer, and administrator workflows.

- Entry point: `src/main.jsx`
- Router: `src/App.jsx`
- Authentication state: `src/context/AuthContext.jsx`
- Platform settings state: `src/context/PlatformSettingsContext.jsx`
- App UI state for theme and saved internships: `src/context/AppContext.jsx`
- Shared Supabase client: `src/lib/supabase.js`
- API modules: `src/lib`
- Public layout and dashboard shell: `src/components/Layout.jsx`

Current provider hierarchy is:

```text
BrowserRouter
  AuthProvider
    PlatformSettingsProvider
      MaintenanceGate
        App
      Toaster
```

`AppProvider` is imported but not mounted. Because `Navbar`, `InternshipCard`, internship pages, and saved-internship UI call `useApp()`, this is the highest-priority runtime issue.

## Completed Features

- Supabase client is centralized in `src/lib/supabase.js`.
- Supabase Auth uses PKCE, persisted sessions, automatic refresh, and URL session detection.
- Auth context loads and verifies the current user with `supabase.auth.getUser()`.
- Student and employer signup forms use React Hook Form and Zod validation.
- Login supports expected role checks for student, employer, and admin login routes.
- Email verification resend flow exists.
- Password reset request and password update flows exist.
- Student onboarding calls `complete_student_onboarding`.
- Employer onboarding calls `complete_employer_onboarding`.
- Public internship listing/detail queries approved, non-expired internships.
- Student applications support apply, list, withdraw, and delete withdrawn application.
- Saved internships API supports list, save, unsave, and saved-state lookup.
- Employer dashboard, listings, post internship, edit internship, lifecycle actions, analytics, applicants, application status updates, and interview scheduling are substantially implemented.
- Admin dashboard, student management, company review, internship review, audit logs, reports, and platform settings screens exist.
- Notifications support list, unread count, mark read, mark all read, delete, and realtime subscriptions.
- Maintenance mode and public internship browsing gates are implemented through platform settings.

## Partially Implemented Features

- Dashboard routes are mixed between real implementations and generic placeholders.
- Payments and pricing are UI/demo only and do not process real payments.
- Public site pages, blog, help, legal, and contact are mostly static/demo content.
- Contact form only displays a toast after a timeout.
- Admin reports depend on `get_admin_reporting_overview`, but CSV helper code contains source artifacts that break export logic.
- Employer access invite API exists, but no route handles `/employer-access/:token`.
- Platform settings UI exists, but database RPCs and RLS are not included in the repository.
- Notifications UI exists, but notification creation/delivery workflows are not included.
- Student and employer profile/storage flows are implemented, but storage policies are not present in the repository.

## Missing Features

- Supabase schema migrations.
- Row Level Security policy migrations.
- Storage bucket policy migrations.
- Payment provider integration.
- Server-side payment webhook verification.
- Persistent contact/support ticket workflow.
- Employer access invite acceptance page.
- Account deletion workflow.
- Automated tests.
- Route-level code splitting.
- Production documentation that matches the current Supabase implementation.

## Known Bugs

- `AppProvider` is not mounted in `src/main.jsx`, causing any component using `useApp()` to throw at runtime.
- `src/App.jsx` contains a stray `s/>` after the admin settings route.
- `src/lib/adminReportsApi.js` contains literal markdown fence artifacts inside JavaScript.
- `src/lib/adminAuditApi.js` contains literal markdown fence artifacts inside JavaScript.
- `src/pages/auth/ForgotPassword.jsx` calls `requestPasswordReset(email)` again in the catch block without `await`.
- Several user-facing strings contain encoding artifacts such as `â€¦`, `Â©`, and `â‚¹`.
- README still describes demo/localStorage behavior and is obsolete.
- Build passes, but Vite warns that the main JS chunk is larger than 500 kB.

## Expected Supabase Tables

### `profiles`

Expected columns:

- `id`
- `email`
- `full_name`
- `phone`
- `avatar_path`
- `role`
- `account_status`
- `email_verified`
- `onboarding_completed`
- `created_at`
- `updated_at`

Relationships:

- `id` references `auth.users.id`.

### `student_profiles`

Expected columns:

- `user_id`
- `college`
- `university`
- `degree`
- `specialization`
- `passing_year`
- `bio`
- `skills`
- `preferred_categories`
- `preferred_locations`
- `preferred_work_modes`
- `available_immediately`
- `portfolio_url`
- `github_url`
- `linkedin_url`
- `primary_resume_path`
- `created_at`
- `updated_at`

Relationships:

- `user_id` references `profiles.id`.

### `employer_profiles`

Expected columns:

- `user_id`
- `designation`
- `department`
- `linkedin_url`
- `created_at`
- `updated_at`

Relationships:

- `user_id` references `profiles.id`.

### `companies`

Expected columns:

- `id`
- `owner_id`
- `name`
- `slug`
- `legal_name`
- `description`
- `industry`
- `company_type`
- `company_size`
- `founded_year`
- `website`
- `business_email`
- `phone`
- `headquarters`
- `gst_number`
- `registration_number`
- `logo_path`
- `cover_path`
- `status`
- `rejection_reason`
- `verified_at`
- `created_at`
- `updated_at`

Relationships:

- `owner_id` references `profiles.id`.

### `internships`

Expected columns:

- `id`
- `employer_id`
- `company_id`
- `title`
- `department`
- `category`
- `location`
- `work_mode`
- `experience_level`
- `duration_months`
- `compensation_type`
- `stipend_min`
- `stipend_max`
- `currency`
- `stipend_period`
- `openings`
- `skills_required`
- `preferred_skills`
- `description`
- `responsibilities`
- `eligibility`
- `perks`
- `screening_steps`
- `start_date`
- `deadline`
- `status`
- `featured`
- `featured_until`
- `rejection_reason`
- `published_at`
- `created_at`
- `updated_at`

Relationships:

- `employer_id` references `profiles.id`.
- `company_id` references `companies.id`.

### `applications`

Expected columns:

- `id`
- `internship_id`
- `student_id`
- `resume_path`
- `cover_letter`
- `screening_answers`
- `status`
- `interview_at`
- `interview_mode`
- `interview_location`
- `meeting_link`
- `interview_notes`
- `employer_notes`
- `rejection_reason`
- `created_at`
- `updated_at`

Relationships:

- `internship_id` references `internships.id`.
- `student_id` references `profiles.id`.
- Unique constraint expected on `(student_id, internship_id)`.

### `saved_internships`

Expected columns:

- `student_id`
- `internship_id`
- `created_at`

Relationships:

- `student_id` references `profiles.id`.
- `internship_id` references `internships.id`.
- Unique constraint expected on `(student_id, internship_id)`.

### `notifications`

Expected columns:

- `id`
- `user_id`
- `title`
- `message`
- `link`
- `read_at`
- `created_at`

Relationships:

- `user_id` references `profiles.id`.

### `platform_settings`

Expected columns:

- `id`
- `platform_name`
- `support_email`
- `maintenance_mode`
- `allow_student_registration`
- `allow_employer_registration`
- `require_company_approval`
- `require_internship_approval`
- `allow_public_internship_browsing`
- `application_withdrawal_enabled`
- `default_report_days`
- `max_active_internships_per_employer`
- `updated_at`
- `updated_by`

### `admin_audit_logs`

Expected columns:

- `id`
- `admin_user_id`
- `entity_type`
- `entity_id`
- `action`
- `old_values`
- `new_values`
- `created_at`

Relationships:

- `admin_user_id` references `profiles.id`.

### `employer_access_invites`

Expected columns inferred from API usage:

- `id`
- `invited_email`
- `company_name`
- `access_path`
- `token`
- `expires_at`
- `used_at`
- `revoked_at`
- `created_at`
- `status`

## Expected Storage Buckets

- `student-avatars`: public student avatar images.
- `student-resumes`: private student resume PDFs, accessed through signed URLs.
- `company-assets`: public company logo and cover images.

An obsolete, unrouted file references a `resumes` bucket. Current storage APIs expect `student-resumes`.

## Security Concerns

- Frontend route guards are not sufficient authorization. Every role-specific operation must be enforced by RLS or secure RPCs.
- Admin screens directly update sensitive tables; RLS must restrict those writes to admin profiles.
- Employer applicant queries must only expose applications for internships owned by that employer.
- Student application and saved-internship writes must only affect the authenticated student's own rows.
- Resume signed URLs must only be issued to the owning student, authorized employer, or authorized admin.
- Public internship reads should expose only approved, published, non-expired internships.
- Platform settings updates must be admin-only.
- Registration settings must be enforced server-side, not only in the frontend.
- Storage object paths should be constrained by authenticated user id or company ownership.
- No service-role or secret key should ever be used in frontend code.

## Prioritized Implementation Roadmap

1. Fix the runtime foundation: mount `AppProvider`, remove stray JSX/text artifacts, fix admin export helpers, and fix duplicate password reset request behavior.
2. Add Supabase schema migrations for all expected core tables, constraints, indexes, and enum/check constraints.
3. Add RLS policies and secure RPCs for profiles, onboarding, admin actions, employer ownership, student ownership, applications, notifications, settings, and storage path updates.
4. Add storage buckets and storage policies for `student-avatars`, `student-resumes`, and `company-assets`.
5. Stabilize student browse, save, apply, withdraw, interviews, profile, avatar, and resume flows end to end.
6. Stabilize employer company approval, internship lifecycle, applicant management, interview scheduling, analytics, and resume access.
7. Stabilize admin company review, internship review, student management, reports, audit logs, platform settings, and notifications.
8. Replace demo payment/contact flows with production backend integrations.
9. Remove obsolete workspace files, update README, and clean encoding artifacts.
10. Add tests and route-level code splitting.

## Acceptance Criteria For Highest-Priority Unfinished Feature

Highest-priority unfinished feature: restore the runtime foundation by correctly mounting `AppProvider` and repairing source artifacts that currently pass build but can break runtime behavior.

Acceptance criteria:

- `AppProvider` wraps all components that call `useApp()`.
- Public routes render without `useApp must be used inside AppProvider` errors.
- Student saved-internship controls can read saved state from context.
- Theme toggle in the public navbar works without crashing.
- Admin settings route has no stray rendered text from malformed JSX.
- Admin reports CSV helpers do not include markdown fence artifacts.
- Admin audit export helper loops correctly and returns accumulated logs.
- Forgot password failure path does not trigger a second reset request.
- `npm run build` passes.
- No application source outside the targeted runtime-fix files is modified when implementing this feature.
