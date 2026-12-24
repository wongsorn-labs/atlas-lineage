import { test, expect } from './fixtures';
import { personCard, selectPerson, showRelationshipRemoval } from '../helpers';

async function addPersonViaUi(page: import('@playwright/test').Page, nickname: string) {
  await page.getByTestId('add-person-button').click();
  await page.getByTestId('nickname-input').fill(nickname);
  await page.getByRole('button', { name: /add person/i }).click();
  await selectPerson(page, nickname);
}

async function addSpouse(page: import('@playwright/test').Page) {
  await addPersonViaUi(page, 'Ada');
  await addPersonViaUi(page, 'Charles');

  await selectPerson(page, 'Ada');
  await personCard(page, 'Ada').getByTestId('add-relationship-button').click();

  const dialog = page.getByRole('dialog');
  await dialog.getByTestId('related-person-select').click();
  await page.getByRole('option', { name: 'Charles' }).click();
  await dialog.getByTestId('relationship-type-select').click();
  await page.getByRole('option', { name: 'Spouse' }).click();
  await dialog.getByRole('button', { name: /add relationship/i }).click();
}

test('add relationship — shown on the card', async ({ signedInPage: page }) => {
  await addSpouse(page);
  await expect(page.getByTestId('relationship-badge').filter({ hasText: /spouse/i })).toBeVisible();
});

test('delete relationship — gone from the card', async ({ signedInPage: page }) => {
  await addSpouse(page);
  await expect(page.getByTestId('relationship-badge').filter({ hasText: /spouse/i })).toBeVisible();

  await showRelationshipRemoval(page, 'Ada');
  await personCard(page, 'Ada').getByTestId('delete-relationship-button').click();
  await page.getByRole('dialog').getByRole('button', { name: 'Remove' }).click();
  await expect(page.getByTestId('relationship-badge').filter({ hasText: /spouse/i })).not.toBeVisible();
});
