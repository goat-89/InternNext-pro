// Resolves the local Supabase URL and keys for e2e runs. Prefers explicit env
// vars; otherwise reads them from the running Supabase CLI. Local dev keys are
// not secrets.

import { execSync } from 'node:child_process'

let cached = null

export function resolveLocalSupabaseEnv() {
  if (cached) {
    return cached
  }

  const fromEnv = {
    url:
      process.env.E2E_SUPABASE_URL ||
      process.env.VITE_SUPABASE_URL ||
      '',
    anonKey:
      process.env.E2E_SUPABASE_ANON_KEY ||
      process.env.VITE_SUPABASE_ANON_KEY ||
      '',
    serviceRoleKey:
      process.env.E2E_SERVICE_ROLE_KEY ||
      process.env.SUPABASE_SERVICE_ROLE_KEY ||
      '',
  }

  if (
    fromEnv.url &&
    fromEnv.anonKey &&
    fromEnv.serviceRoleKey
  ) {
    cached = fromEnv
    return cached
  }

  let output = ''
  try {
    output = execSync('npx supabase status -o env', {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    })
  } catch {
    output = ''
  }

  const pick = (key) =>
    output.match(
      new RegExp(`${key}="?([^"\\n\\r]+)`)
    )?.[1] || ''

  cached = {
    url: fromEnv.url || pick('API_URL'),
    anonKey: fromEnv.anonKey || pick('ANON_KEY'),
    serviceRoleKey:
      fromEnv.serviceRoleKey ||
      pick('SERVICE_ROLE_KEY'),
  }

  return cached
}
