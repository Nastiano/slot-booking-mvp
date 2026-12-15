import { defineConfig, devices } from '@playwright/test'

const launchOptions = process.env.PLAYWRIGHT_CHROMIUM_PATH ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH } : {}

export default defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: true,
  reporter: 'list',
  use: { baseURL: 'http://127.0.0.1:4177/slot-booking-mvp/', trace: 'retain-on-failure' },
  projects: [
    { name: 'desktop', use: { browserName: 'chromium', viewport: { width: 1440, height: 900 }, launchOptions } },
    { name: 'tablet', use: { ...devices['iPad Mini'], browserName: 'chromium', launchOptions } },
    { name: 'phone', use: { ...devices['iPhone 17'], browserName: 'chromium', launchOptions } },
  ],
  webServer: {
    command: 'npm run preview -- --port 4177 --strictPort --host 127.0.0.1',
    url: 'http://127.0.0.1:4177/slot-booking-mvp/',
    reuseExistingServer: true,
  },
})
