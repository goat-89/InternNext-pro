import {
  expect,
  test,
} from '@playwright/test'

import { installSafeFailureArtifacts } from './support/safeArtifacts.js'
import { loginStudent } from './support/auth.js'
import { seededData } from './support/seed.mjs'

// Mutation flows run only against the locally seeded, disposable fixtures.
const localOnly = Boolean(process.env.E2E_LOCAL)

test.describe('student application lifecycle', () => {
  installSafeFailureArtifacts(test)

  test.skip(
    !localOnly,
    'Local seeded fixtures required (run npm run test:e2e:local).'
  )

  test('student can apply to and withdraw from an internship', async ({
    page,
  }) => {
    await loginStudent(page)

    // Open the seeded internship from the listing.
    await page.goto('/internships')
    await page
      .getByRole('link', {
        name: seededData.internshipTitle,
      })
      .first()
      .click()

    await page.waitForURL('**/internships/**')

    // Apply.
    const applyButton = page.getByRole('button', {
      name: 'Apply now',
    })
    await expect(applyButton).toBeEnabled()
    await applyButton.click()

    // Wait for the request to actually complete before navigating away, so the
    // in-flight insert is not cancelled by the navigation.
    await expect(
      page.getByText(
        'Application submitted successfully.'
      )
    ).toBeVisible({ timeout: 15_000 })

    // The application appears in the student's applications table.
    await page.goto('/student/applications')

    const row = page.getByRole('row', {
      name: new RegExp(
        seededData.internshipTitle
      ),
    })
    await expect(row).toBeVisible()

    // Withdraw (accept the confirm dialog).
    page.once('dialog', (dialog) =>
      dialog.accept()
    )
    await row
      .getByRole('button', { name: 'Withdraw' })
      .click()

    await expect(
      row.getByText('Withdrawn')
    ).toBeVisible({ timeout: 15_000 })
  })
})
