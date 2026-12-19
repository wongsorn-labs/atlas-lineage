import { test, expect } from '@playwright/test';
import { clearDatabase, createPerson, createPeriod, loginTestUser } from './helpers';

let treeId: number;

test.beforeEach(async ({ context }) => {
  await loginTestUser(context.request);
  treeId = await clearDatabase(context.request);
});

test('search finds a person by the group they are known through', async ({ page, context }) => {
  const ada = await createPerson(context.request, treeId, 'Ada');
  await createPerson(context.request, treeId, 'Charles');
  await createPeriod(context.request, treeId, ada.id, 'Analytical club', 2010, 2012);

  await page.goto('/');
  await page.locator('[data-testid="person-search"]:visible').fill('analytical');
  const results = page.getByTestId('person-search-results');
  await expect(results.getByRole('button', { name: 'Ada', exact: true })).toBeVisible();
  await expect(results).toContainText('Analytical club');
  await expect(results.getByRole('button', { name: 'Charles' })).toHaveCount(0);
});

test('the people view lists everyone and filters by group', async ({ page, context }) => {
  const ada = await createPerson(context.request, treeId, 'Ada');
  await createPerson(context.request, treeId, 'Charles');
  await createPeriod(context.request, treeId, ada.id, 'Analytical club', 2010, 2012);

  await page.goto('/');
  await page.getByRole('button', { name: 'People', exact: true }).click();
  const list = page.getByTestId('people-list');
  await expect(list.getByRole('button')).toHaveCount(2);

  await page.getByTestId('people-group-filter').click();
  await page.getByRole('option', { name: 'No group' }).click();
  await expect(list.getByRole('button')).toHaveCount(1);
  await list.getByRole('button', { name: 'Charles', exact: true }).click();
  await expect(page.getByTestId('person-panel')).toBeVisible();
});
