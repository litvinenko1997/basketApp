import { defineConfig } from '@playwright/test'
export default defineConfig({
  testDir: './tests/browser',
  timeout: 90000,
  workers: 1,
  use: {
    baseURL: process.env.BASKET_URL || 'http://127.0.0.1:4287/',
    actionTimeout: 10000,
    browserName: 'chromium',
    channel: process.env.BASKET_BROWSER || undefined,
    locale: 'ru-RU',
    trace: 'retain-on-failure',
  },
  globalSetup: './tests/startPreview.ts',
})
