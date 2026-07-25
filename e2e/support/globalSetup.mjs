// Playwright global setup. Seeds disposable fixtures into the local Supabase
// only when E2E_LOCAL is set, so staging/CI runs against real credentials are
// never reseeded.

import { resolveLocalSupabaseEnv } from './localEnv.mjs'
import { seed } from './seed.mjs'

export default async function globalSetup() {
  if (!process.env.E2E_LOCAL) {
    return
  }

  const env = resolveLocalSupabaseEnv()

  if (!env.url || !env.serviceRoleKey) {
    throw new Error(
      'E2E_LOCAL is set but local Supabase is not reachable. Run `npx supabase start` first.'
    )
  }

  await seed({
    url: env.url,
    serviceRoleKey: env.serviceRoleKey,
  })
}
