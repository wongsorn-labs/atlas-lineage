import { test as base, expect, type Page } from '@playwright/test';
import { createMockDataStore, installMockDataApi, type MockDataStore } from './mock-data-api';

export const test = base.extend<{ mockDataStore: MockDataStore; signedInPage: Page }>({
  mockDataStore: async ({ context }, use) => {
    const store = createMockDataStore();
    await installMockDataApi(context, store);
    await use(store);
  },
  signedInPage: async ({ page, mockDataStore }, use) => {
    void mockDataStore; // installs the mocked session and data before the app loads
    await page.goto('/');
    await expect(page.getByTestId('add-person-button')).toBeVisible();
    await use(page);
  },
});

export { expect };
