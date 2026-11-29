import { test, expect } from '@playwright/test';
import { clearDatabase, createPerson, loginTestUser, personCard, selectPerson } from './helpers';
import { API_URL } from '../e2e.config';

let treeId: number;

test.beforeEach(async ({ context }) => {
  await loginTestUser(context.request);
  treeId = await clearDatabase(context.request);
  const defs = await (await context.request.get(`${API_URL}/field-definitions?treeId=${treeId}`)).json();
  for (const d of defs) await context.request.delete(`${API_URL}/field-definitions/${d.id}?treeId=${treeId}`);
});

test('a custom field set by the group owner shows its value on the card', async ({ page, context }) => {
  const def = await (
    await context.request.post(`${API_URL}/field-definitions?treeId=${treeId}`, {
      data: { label: 'School', category: 'Education' },
    })
  ).json();
  const res = await context.request.post(`${API_URL}/persons`, {
    data: { treeId, nickname: 'Ada', attributes: { [def.key]: 'Lampang Wittaya' } },
  });
  expect(res.ok()).toBe(true);

  await page.goto('/');
  await selectPerson(page, 'Ada');
  const card = personCard(page, 'Ada');
  await expect(card.getByText('School')).toBeVisible();
  await expect(card.getByText('Lampang Wittaya')).toBeVisible();
});

test('an attribute for a field that does not exist is rejected by the API', async ({ context }) => {
  const res = await context.request.post(`${API_URL}/persons`, {
    data: { treeId, nickname: 'Ada', attributes: { not_a_field: 'x' } },
  });
  expect(res.status()).toBe(400);
});

test('a duplicate field key is refused with 409, not a server error', async ({ context }) => {
  const url = `${API_URL}/field-definitions?treeId=${treeId}`;
  expect((await context.request.post(url, { data: { label: 'A', key: 'dup_key' } })).status()).toBe(201);
  expect((await context.request.post(url, { data: { label: 'B', key: 'dup_key' } })).status()).toBe(409);
});

test('a nickname longer than 60 characters is rejected by the API', async ({ context }) => {
  const res = await context.request.post(`${API_URL}/persons`, { data: { treeId, nickname: 'x'.repeat(61) } });
  expect(res.status()).toBe(400);
});

test('relationship rows on the card open the other person', async ({ page, context }) => {
  const ada = await createPerson(context.request, treeId, 'Ada');
  const charles = await createPerson(context.request, treeId, 'Charles');
  await context.request.post(`${API_URL}/relationships`, {
    data: { treeId, personId: charles.id, relatedPersonId: ada.id, type: 'parent' },
  });

  await page.goto('/');
  await selectPerson(page, 'Ada');
  await expect(page.getByTestId('relationship-badge').filter({ hasText: /parent/i })).toBeVisible();
  await personCard(page, 'Ada').getByRole('button', { name: 'Charles', exact: true }).click();
  await expect(personCard(page, 'Charles')).toBeVisible();
});
