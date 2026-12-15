import { expect, test, type Page } from '@playwright/test'

function trackErrors(page: Page) {
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('console', (message) => message.type() === 'error' && errors.push(message.text()))
  return errors
}

test('booking page loads without errors and fits the screen', async ({ page }) => {
  const errors = trackErrors(page)
  await page.goto('./')
  await expect(page.getByRole('radio', { name: /First visit/ })).toBeChecked()
  const width = page.viewportSize()!.width
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width)
  await page.screenshot({ path: `test-results/screens/${test.info().project.name}-book.png`, fullPage: true })
  await page.getByRole('link', { name: 'Day view' }).click()
  await expect(page.getByTestId('booking')).toHaveCount(4)
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width)
  await page.screenshot({ path: `test-results/screens/${test.info().project.name}-day.png`, fullPage: true })
  expect(errors).toEqual([])
})

test('a booked time disappears from the free times and persists after reload', async ({ page }) => {
  await page.goto('./')
  const times = page.getByRole('group', { name: 'Time' }).getByRole('button')
  const first = times.first()
  const label = (await first.textContent())!
  await first.click()
  await page.getByLabel('Full name').fill('Ana Soto')
  await page.getByLabel('Email').fill('ana@example.com')
  await page.getByRole('button', { name: 'Request booking' }).click()
  await expect(page.getByRole('heading', { name: 'Booking requested' })).toBeVisible()
  await page.getByRole('button', { name: 'Book another' }).click()
  await expect(times.first()).not.toHaveText(label)
  await page.reload()
  await page.getByRole('link', { name: 'Day view' }).click()
  await page.getByRole('radio', { name: /, [1-9]\d* bookings?$/ }).first().check()
  await expect(page.getByRole('radio', { name: /, [1-9]\d* bookings?$/ }).first()).toBeChecked()
})

test('Spanish interface', async ({ page }) => {
  await page.goto('./')
  await page.getByRole('button', { name: 'ES', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Solicitar reserva' })).toBeVisible()
  await expect(page.getByRole('radio', { name: /Primera consulta/ })).toBeVisible()
  await expect(page.locator('html')).toHaveAttribute('lang', 'es')
})
