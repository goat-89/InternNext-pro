import {
  defineConfig,
} from '@playwright/test'

import { resolveLocalSupabaseEnv } from './e2e/support/localEnv.mjs'

const externalBaseUrl =
  process.env.E2E_BASE_URL
const baseURL =
  externalBaseUrl ||
  'http://127.0.0.1:5173'

const isLocal = Boolean(process.env.E2E_LOCAL)

// For a local run, point the dev server at the running local Supabase.
const localSupabase = isLocal
  ? resolveLocalSupabaseEnv()
  : {}

const devServerEnv = isLocal
  ? {
      VITE_SUPABASE_URL: localSupabase.url,
      VITE_SUPABASE_ANON_KEY: localSupabase.anonKey,
    }
  : {}

export default defineConfig({
  testDir: './e2e',
  outputDir: 'test-results',
  globalSetup: './e2e/support/globalSetup.mjs',
  fullyParallel: false,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  workers: 1,
  reporter: [
    ['list'],
    [
      'html',
      {
        outputFolder:
          'playwright-report',
        open: 'never',
      },
    ],
  ],
  use: {
    baseURL,
    screenshot: 'off',
    trace: 'off',
    video: 'off',
    actionTimeout: 10_000,
    navigationTimeout: 20_000,
  },
  webServer: externalBaseUrl
    ? undefined
    : {
        command:
          'npm run dev -- --host 127.0.0.1',
        url: baseURL,
        // For local mutation runs always start a fresh server bound to local
        // Supabase, so tests never accidentally hit another environment.
        reuseExistingServer: !isLocal,
        timeout: 120_000,
        env: devServerEnv,
      },
  projects: [
    {
      name: 'desktop-chromium',
      use: {
        browserName: 'chromium',
        viewport: {
          width: 1280,
          height: 720,
        },
      },
    },
    {
      name: 'mobile-chromium',
      testMatch:
        /responsive\.spec\.js/,
      use: {
        browserName: 'chromium',
        viewport: {
          width: 390,
          height: 844,
        },
      },
    },
  ],
})
