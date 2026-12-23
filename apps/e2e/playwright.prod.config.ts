import { defineConfig } from '@playwright/test';
import { PROD_URL } from './prod.e2e.config';

// Prod smoke suite: drives the already-deployed production build at
// PROD_URL over the real network. No webServer/globalSetup: there's nothing
// to start locally and no migrations to run. Production only offers Google
// sign-in, which a test cannot complete, so signed-in tests use a mocked
// session and mocked data (see tests/prod/mock-data-api.ts).
export default defineConfig({
  testDir: './tests/prod',
  reporter: process.env.CI ? [['html', { open: 'never' }], ['github']] : 'list',
  use: {
    baseURL: PROD_URL,
    // The PWA service worker could answer requests before the route mocks see them.
    serviceWorkers: 'block',
    ...(process.env.PLAYWRIGHT_CHROMIUM_PATH
      ? { launchOptions: { executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH } }
      : {}),
  },
  workers: 1,
});
