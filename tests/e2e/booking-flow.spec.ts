import { test, expect } from '@playwright/test'

test.describe('Booking flow', () => {
  test('landing page loads and has book CTA', async ({ page }) => {
    await page.goto('/')
    await expect(page.locator('h1')).toBeVisible()
    await expect(page.getByRole('link', { name: /réserver/i }).first()).toBeVisible()
  })

  test('booking page shows step 1 (barber selection)', async ({ page }) => {
    await page.goto('/booking')
    await expect(page.locator('h2').filter({ hasText: /coiffeur/i })).toBeVisible()
  })

  test('health check endpoint returns ok', async ({ request }) => {
    const response = await request.get('/api/health')
    expect(response.status()).toBe(200)
    const body = await response.json()
    expect(body.status).toBe('ok')
  })

  test('barbers page lists barbers', async ({ page }) => {
    await page.goto('/barbers')
    await expect(page.locator('h1')).toContainText(/coiffeur/i)
  })
})
