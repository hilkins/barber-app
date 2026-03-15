import { test, expect } from '@playwright/test'

test.describe('Loyalty', () => {
  test('loyalty page requires authentication', async ({ page }) => {
    await page.goto('/loyalty')
    await expect(page).toHaveURL(/auth\/login|booking/)
  })

  test('history page requires authentication', async ({ page }) => {
    await page.goto('/history')
    await expect(page).toHaveURL(/auth\/login|booking/)
  })
})
