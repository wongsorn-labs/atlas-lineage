import { test, expect } from './fixtures';
import { personCard, selectPerson } from '../helpers';

// GET /persons is mocked and starts empty for every test (fresh mockDataStore
// per test, see fixtures.ts), regardless of what real people exist in prod.
// People are found with the top-bar search; there is no people list.

async function addPersonViaUi(page: import('@playwright/test').Page, nickname: string) {
  await page.getByTestId('add-person-button').click();
  await page.getByTestId('nickname-input').fill(nickname);
  await page.getByRole('button', { name: /add person/i }).click();
  // Seed through the UI rather than the mock store: the real treeId for this prod
  // account is only known once the app resolves it from the real GET /trees.
  await selectPerson(page, nickname);
}

test('add person with only a nickname — found by search', async ({ signedInPage: page }) => {
  await addPersonViaUi(page, 'Ada');
  await expect(personCard(page, 'Ada')).toBeVisible();
});

test('edit person — new nickname shown on the card', async ({ signedInPage: page }) => {
  await addPersonViaUi(page, 'Ada');
  await personCard(page, 'Ada').getByTestId('edit-person-button').click();
  await page.getByTestId('nickname-input').fill('Ada Byron');
  await page.getByRole('button', { name: /update/i }).click();
  await expect(personCard(page, 'Ada Byron')).toBeVisible();
});

test('delete person — no longer found by search', async ({ signedInPage: page }) => {
  await addPersonViaUi(page, 'Grace');
  await personCard(page, 'Grace').getByTestId('delete-person-button').click();
  // The confirmation is a dialog, not a native confirm().
  await page.getByRole('dialog').getByRole('button', { name: 'Delete' }).click();
  await expect(page.getByTestId('person-panel')).not.toBeVisible();

  await page.locator('[data-testid="person-search"]:visible').fill('Grace');
  await expect(page.getByTestId('person-search-results')).toContainText(/no people found/i);
});

test('validation — nickname required error shown', async ({ signedInPage: page }) => {
  await page.getByTestId('add-person-button').click();
  await page.getByRole('button', { name: /add person/i }).click();
  await expect(page.getByText('Nickname is required')).toBeVisible();
});
