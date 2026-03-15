import { test, expect } from '@playwright/test'

test.describe('No-show flow', () => {
  test('barber dashboard requires authentication', async ({ page }) => {
    await page.goto('/dashboard')
    // Should redirect to /auth/login
    await expect(page).toHaveURL(/auth\/login|booking/)
  })

  test('admin dashboard requires authentication', async ({ page }) => {
    await page.goto('/admin')
    await expect(page).toHaveURL(/auth\/login|booking/)
  })
})
