import { test, expect } from '@playwright/test';
import { clearDatabase, createPerson, loginTestUser, personCard, selectPerson } from './helpers';
import { API_URL } from '../e2e.config';

test('a birthplace is chosen by province, district and subdistrict, and pinned there', async ({ page, context }) => {
  await loginTestUser(context.request);
  const treeId = await clearDatabase(context.request);
  await createPerson(context.request, treeId, 'Ada');

  await page.goto('/');
  await selectPerson(page, 'Ada');
  await page.getByTestId('edit-person-button').click();
  const form = page.getByRole('dialog');
  await form.getByRole('button', { name: /birth and death/i }).click();
  await form.getByLabel('Province', { exact: true }).selectOption('Chiang Rai');
  await form.getByLabel('District', { exact: true }).selectOption('Wiang Kaen');
  await form.getByLabel('Subdistrict', { exact: true }).selectOption('Muang Yai');
  await expect(form.getByTestId('place-status')).toHaveText('Muang Yai is pinned on the map');
  await form.getByRole('button', { name: /update/i }).click();
  await expect(form).toBeHidden();
  await expect(personCard(page, 'Ada')).toContainText('Muang Yai, Wiang Kaen, Chiang Rai');

  const [ada] = await (await context.request.get(`${API_URL}/persons?treeId=${treeId}`)).json();
  expect(ada).toMatchObject({ birthPlace: 'Muang Yai, Wiang Kaen, Chiang Rai', birthLat: 20.1132, birthLng: 100.5407 });

  await page.getByTestId('edit-person-button').click();
  await expect(form.getByLabel('Subdistrict', { exact: true }).locator('option:checked')).toHaveText('Muang Yai');
});
