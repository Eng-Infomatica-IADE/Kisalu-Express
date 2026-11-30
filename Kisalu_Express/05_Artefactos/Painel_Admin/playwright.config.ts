import { defineConfig, devices } from '@playwright/test';

const PORTA = 4300;

/**
 * E2E contra a API simulada (e2e/api-simulada.ts). O painel corre com a configuração "e2e"
 * (apiUrl = /api, na mesma origem). Para usar o Chrome instalado em vez do Chromium do
 * Playwright: PW_CHANNEL=chrome npm run e2e
 */
export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  forbidOnly: !!process.env['CI'],
  retries: process.env['CI'] ? 2 : 0,
  reporter: process.env['CI'] ? 'github' : 'list',
  use: {
    baseURL: `http://localhost:${PORTA}`,
    locale: 'pt-PT',
    timezoneId: 'Africa/Luanda',
    trace: 'retain-on-failure',
    ...devices['Desktop Chrome'],
    ...(process.env['PW_CHANNEL'] ? { channel: process.env['PW_CHANNEL'] } : {}),
    viewport: { width: 1440, height: 900 },
  },
  webServer: {
    command: `npx ng serve --configuration e2e --port ${PORTA}`,
    url: `http://localhost:${PORTA}`,
    reuseExistingServer: !process.env['CI'],
    timeout: 180_000,
  },
});
