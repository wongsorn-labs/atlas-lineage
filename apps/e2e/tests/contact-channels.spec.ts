import { test, expect } from '@playwright/test';
import { clearDatabase, createPerson, loginTestUser, personCard, selectPerson } from './helpers';
import { API_URL } from '../e2e.config';

test('several phones, an account and a job title are saved, shown and found by search', async ({ page, context }) => {
  await loginTestUser(context.request);
  const treeId = await clearDatabase(context.request);
  await createPerson(context.request, treeId, 'Ada');

  await page.goto('/');
  await selectPerson(page, 'Ada');
  await page.getByTestId('edit-person-button').click();
  const form = page.getByRole('dialog');
  await form.getByRole('button', { name: /work and contact/i }).click();
  await form.getByTestId('job-title-input').fill('Accountant');
  const rows = form.getByTestId('contact-channel-row');
  await form.getByRole('button', { name: 'Phone', exact: true }).click();
  await rows.nth(0).getByLabel('Phone', { exact: true }).fill('081-234-5678');
  await form.getByRole('button', { name: 'Phone', exact: true }).click();
  await rows.nth(1).getByLabel('Phone', { exact: true }).fill('02 000 0000');
  await rows.nth(1).getByLabel('Label').fill('work');
  await form.getByRole('button', { name: 'Social media' }).click();
  await rows.nth(2).getByLabel('Type').selectOption('instagram');
  await rows.nth(2).getByLabel('Instagram', { exact: true }).fill('https://www.instagram.com/ada.l');
  await form.getByRole('button', { name: /update/i }).click();
  await expect(form).toBeHidden();

  await page.reload();
  await page.locator('[data-testid="person-search"]:visible').fill('0812345678');
  await page.getByTestId('person-search-results').getByRole('button', { name: /Ada/ }).click();
  const card = personCard(page, 'Ada');
  await expect(card.getByTestId('person-job-title')).toHaveText('Accountant');
  await expect(card.getByRole('link', { name: '081-234-5678' })).toHaveAttribute('href', 'tel:0812345678');
  await expect(card.getByRole('link', { name: '02 000 0000' })).toBeVisible();
  await expect(card.getByRole('link', { name: 'instagram.com/ada.l' })).toHaveAttribute('href', 'https://www.instagram.com/ada.l');

  // Another edit through the API leaves them alone, and null empties them.
  const [ada] = await (await context.request.get(`${API_URL}/persons?treeId=${treeId}`)).json();
  const patch = async (data: object) =>
    (await context.request.patch(`${API_URL}/persons/${ada.id}?treeId=${treeId}`, { data })).json();
  expect((await patch({ notes: 'x' })).contactChannels).toHaveLength(3);
  expect(await patch({ contactChannels: null, jobTitle: null })).toMatchObject({ contactChannels: [], jobTitle: null });
});
