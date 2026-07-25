import {
  expect,
  test,
} from '@playwright/test'

import { installSafeFailureArtifacts } from './support/safeArtifacts.js'
import { loginEmployer } from './support/auth.js'

const localOnly = Boolean(process.env.E2E_LOCAL)

test.describe('employer applicant pipeline', () => {
  installSafeFailureArtifacts(test)

  test.skip(
    !localOnly,
    'Local seeded fixtures required (run npm run test:e2e:local).'
  )

  test('employer can advance a candidate to the next stage', async ({
    page,
  }) => {
    await loginEmployer(page)

    await page.goto('/employer/pipeline')

    // The seeded applicant starts in the Applied stage.
    const card = page
      .locator('article', {
        hasText: 'E2E Applicant',
      })
      .first()
    await expect(card).toBeVisible({
      timeout: 15_000,
    })

    // Advance to the next pipeline stage.
    await card
      .getByRole('button', {
        name: /Move to Under review/i,
      })
      .click()

    // A confirmation toast reports the move.
    await expect(
      page.getByText('Moved to Under review.')
    ).toBeVisible({ timeout: 15_000 })
  })
})
