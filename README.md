# InternNext Pro
A production-style React/Vite frontend for a role-based internship marketplace.

## Run
```bash
npm install
npm run dev
```

## Demo roles
Open `/login` and select Student, Employer, or Admin. Demo state is persisted in localStorage.

## Production integration
Replace the local context actions with a service layer connected to Supabase. Use private resume storage, RLS policies, employer ownership, unique application constraints, and server-verified payment webhooks.
