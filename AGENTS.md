# InternNext Pro — Codex Instructions

## Project

InternNext Pro is a Vite + React + Supabase internship platform.

## Main technologies

- React
- Vite
- React Router
- Supabase Authentication
- Supabase PostgreSQL
- Supabase Storage
- Tailwind CSS
- React Hook Form
- Zod

## Available commands

- Install dependencies: npm install
- Run development server: npm run dev
- Production build: npm run build
- Preview production build: npm run preview

## Environment rules

- Never display or modify values inside .env.
- Never commit .env files.
- Only refer to environment variable names.
- Never add a Supabase service-role or secret key to frontend code.
- Frontend Supabase access must use the publishable key.
- Do not disable Row Level Security.

## Code rules

- Understand existing architecture before making changes.
- Do not rewrite working modules unnecessarily.
- Prefer small, focused changes.
- Preserve the existing UI design unless a task requires UI changes.
- Reuse the existing Supabase client from src/lib/supabase.js.
- Reuse existing API modules from src/lib.
- Do not create duplicate Supabase clients.
- Do not introduce mock data into production flows.
- Handle loading, empty, success and error states.
- Validate forms using existing React Hook Form and Zod patterns.
- Preserve student, employer and administrator role separation.

## Git rules

- Work on one feature at a time.
- Show the proposed files before editing.
- Run npm run build after every task.
- Do not commit automatically unless explicitly instructed.
- Do not modify unrelated files.

## Database rules

- Identify required tables before changing database-related code.
- Provide SQL migrations separately when schema changes are needed.
- Include appropriate RLS policies with database changes.
- Never delete tables or production data.
- Do not guess table or column names without checking existing queries.

## Current objective

First audit the existing partially implemented project.

Identify:

- completed features
- partially implemented features
- placeholder or mock features
- broken features
- expected Supabase tables
- missing RLS policies
- security risks
- recommended implementation order
