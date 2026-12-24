import { test, expect } from '@playwright/test';
import { clearDatabase, createPerson, loginTestUser, openCardMenu, personCard, selectPerson } from './helpers';

let treeId: number;

test.beforeEach(async ({ context }) => {
  await loginTestUser(context.request);
  treeId = await clearDatabase(context.request);
});

test('add person with only a nickname — found by search', async ({ page }) => {
  await page.goto('/');
  await page.getByTestId('add-person-button').click();
  await page.getByTestId('nickname-input').fill('Ada');
  await page.getByRole('button', { name: /add person/i }).click();

  await selectPerson(page, 'Ada');
  await expect(personCard(page, 'Ada')).toBeVisible();
});

test('edit person — new nickname shown on the card', async ({ page, context }) => {
  await createPerson(context.request, treeId, 'Ada');
  await page.goto('/');
  await selectPerson(page, 'Ada');
  await personCard(page, 'Ada').getByTestId('edit-person-button').click();
  await page.getByTestId('nickname-input').fill('Ada Byron');
  await page.getByRole('button', { name: /update/i }).click();
  await expect(personCard(page, 'Ada Byron')).toBeVisible();
});

test('delete person — no longer found by search', async ({ page, context }) => {
  await createPerson(context.request, treeId, 'Grace');
  await page.goto('/');
  await selectPerson(page, 'Grace');
  await openCardMenu(page, 'Grace');
  await page.getByTestId('delete-person-button').click();
  // The confirmation is a dialog, not a native confirm().
  await page.getByRole('dialog').getByRole('button', { name: 'Delete' }).click();
  await expect(page.getByTestId('person-panel')).not.toBeVisible();

  await page.locator('[data-testid="person-search"]:visible').fill('Grace');
  await expect(page.getByTestId('person-search-results')).toContainText(/no people found/i);
});

test('validation — nickname required error shown', async ({ page }) => {
  await page.goto('/');
  await page.getByTestId('add-person-button').click();
  await page.getByRole('button', { name: /add person/i }).click();
  await expect(page.getByText('Nickname is required')).toBeVisible();
});
