// Standalone seed runner: `node e2e/support/runSeed.mjs`.
import { resolveLocalSupabaseEnv } from './localEnv.mjs'
import { seed } from './seed.mjs'

const env = resolveLocalSupabaseEnv()

if (!env.url || !env.serviceRoleKey) {
  console.error(
    'Could not resolve local Supabase url/service key. Is `supabase start` running?'
  )
  process.exit(1)
}

seed({
  url: env.url,
  serviceRoleKey: env.serviceRoleKey,
})
  .then((result) => {
    console.log(
      'Seeded e2e fixtures:',
      JSON.stringify(result, null, 2)
    )
  })
  .catch((error) => {
    console.error('Seed failed:', error.message)
    process.exit(1)
  })
