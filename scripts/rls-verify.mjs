#!/usr/bin/env node
// Runs the Supabase authorization verification SQL against a target database.
//
// The catalog check is read-only and safe anywhere. The behavior check seeds
// synthetic users/rows inside a transaction and rolls everything back, so it
// must only be pointed at a local or dedicated staging database — never
// production.
//
// Usage:
//   DATABASE_URL=postgresql://... node scripts/rls-verify.mjs
//   node scripts/rls-verify.mjs --catalog-only
//
// With no DATABASE_URL it defaults to the local Supabase database
// (postgresql://postgres:postgres@127.0.0.1:54322/postgres).

import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import process from 'node:process'

let pg
try {
  pg = (await import('pg')).default
} catch {
  console.error(
    'The "pg" package is required. Install dev dependencies first (npm install).'
  )
  process.exit(1)
}

const here = dirname(fileURLToPath(import.meta.url))
const root = join(here, '..')

const connectionString =
  process.env.DATABASE_URL ||
  'postgresql://postgres:postgres@127.0.0.1:54322/postgres'

const catalogOnly = process.argv.includes(
  '--catalog-only'
)

const files = [
  [
    'catalog',
    'supabase/tests/authorization_catalog_verification.sql',
  ],
]

if (!catalogOnly) {
  files.push([
    'behavior',
    'supabase/tests/authorization_behavior_verification.sql',
  ])
}

async function run() {
  const client = new pg.Client({ connectionString })
  const notices = []

  client.on('notice', (notice) => {
    if (notice?.message) {
      notices.push(notice.message)
    }
  })

  await client.connect()

  try {
    for (const [name, relativePath] of files) {
      const sql = readFileSync(
        join(root, relativePath),
        'utf8'
      )

      process.stdout.write(
        `Running ${name} verification… `
      )

      await client.query(sql)

      process.stdout.write('OK\n')
    }
  } finally {
    await client.end()
  }

  if (notices.length > 0) {
    console.log(
      notices
        .map((message) => `  • ${message}`)
        .join('\n')
    )
  }

  console.log(
    '\nAll authorization verifications passed.'
  )
}

run().catch((error) => {
  console.error(
    '\nAuthorization verification FAILED:'
  )
  console.error(error.message)
  process.exit(1)
})
