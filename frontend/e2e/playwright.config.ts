// End-to-end journeys: owner, front desk, trainer and member, English and Marathi, phone size.
//   cd frontend && npx playwright test -c e2e
// Starts its own backend (port 8021, e2e/.tmp/e2e.sqlite) and Vite (port 5190); never touches
// the developer's servers or database. Locally it uses the installed Chrome; CI installs Chromium.
import { defineConfig, devices } from '@playwright/test';
import { resolve } from 'node:path';

const db = resolve(import.meta.dirname, '.tmp/e2e.sqlite');
const backendEnv = {
  APP_ENV: 'local',
  APP_DEBUG: 'false',
  DB_CONNECTION: 'sqlite',
  DB_DATABASE: db,
  CACHE_STORE: 'array',
  QUEUE_CONNECTION: 'sync',
  PAYMENTS_FAKE: 'true',
  PHP_CLI_SERVER_WORKERS: '4',
};

export default defineConfig({
  testDir: '.',
  testMatch: /.*\.spec\.ts/,
  testIgnore: ['**/.tmp/**'],
  globalSetup: './global-setup.ts',
  fullyParallel: false,
  workers: 1,
  timeout: 60_000,
  expect: { timeout: 15_000 },
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never', outputFolder: '../playwright-report' }]] : 'list',
  outputDir: '../test-results',
  use: {
    baseURL: 'http://127.0.0.1:5190',
    ...devices['Pixel 5'],
    viewport: { width: 375, height: 812 },
    channel: process.env.CI ? undefined : 'chrome',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  webServer: [
    {
      command: 'php artisan serve --host=127.0.0.1 --port=8021',
      cwd: resolve(import.meta.dirname, '../../backend'),
      env: backendEnv,
      url: 'http://127.0.0.1:8021/up',
      reuseExistingServer: false,
      timeout: 60_000,
    },
    {
      // The production build (what phones get), served by `vite preview`.
      command: 'npx vite build --logLevel error && npx vite preview --config e2e/vite.e2e.config.ts',
      cwd: resolve(import.meta.dirname, '..'),
      url: 'http://127.0.0.1:5190',
      reuseExistingServer: false,
      timeout: 300_000,
    },
  ],
});
