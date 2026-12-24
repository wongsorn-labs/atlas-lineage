import { test, expect } from '@playwright/test';
import { clearDatabase, createPerson, loginTestUser, personCard, selectPerson, showRelationshipRemoval } from './helpers';
import { API_URL } from '../e2e.config';

let treeId: number;

test.beforeEach(async ({ context }) => {
  await loginTestUser(context.request);
  treeId = await clearDatabase(context.request);
});

test('add relationship — shown on the card', async ({ page, context }) => {
  await createPerson(context.request, treeId, 'Ada');
  await createPerson(context.request, treeId, 'Charles');

  await page.goto('/');
  await selectPerson(page, 'Ada');
  await personCard(page, 'Ada').getByTestId('add-relationship-button').click();

  const dialog = page.getByRole('dialog');
  await dialog.getByTestId('related-person-select').click();
  await page.getByRole('option', { name: 'Charles' }).click();
  await dialog.getByTestId('relationship-type-select').click();
  await page.getByRole('option', { name: 'Spouse' }).click();
  await dialog.getByRole('button', { name: /add relationship/i }).click();

  await expect(page.getByTestId('relationship-badge').filter({ hasText: /spouse/i })).toBeVisible();
});

test('delete relationship — gone from the card', async ({ page, context }) => {
  const ada = await createPerson(context.request, treeId, 'Ada');
  const charles = await createPerson(context.request, treeId, 'Charles');
  await context.request.post(`${API_URL}/relationships`, {
    data: { treeId, personId: ada.id, relatedPersonId: charles.id, type: 'spouse' },
  });

  await page.goto('/');
  await selectPerson(page, 'Ada');
  await expect(page.getByTestId('relationship-badge').filter({ hasText: /spouse/i })).toBeVisible();

  await showRelationshipRemoval(page, 'Ada');
  await personCard(page, 'Ada').getByTestId('delete-relationship-button').click();
  await page.getByRole('dialog').getByRole('button', { name: 'Remove' }).click();
  await expect(page.getByTestId('relationship-badge').filter({ hasText: /spouse/i })).not.toBeVisible();
});
