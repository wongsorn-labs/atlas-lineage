import { test, expect } from '@playwright/test';
import { API_URL } from '../e2e.config';
import { clearDatabase, createPerson, createPeriod, getGroupNames, loginTestUser, openTimeline } from './helpers';

let treeId: number;

test.beforeEach(async ({ context }) => {
  await loginTestUser(context.request);
  treeId = await clearDatabase(context.request);
});

test('add a period from the dialog — its group appears as a lane', async ({ page, context }) => {
  await createPerson(context.request, treeId, 'Ada');
  await openTimeline(page);

  await page.getByRole('button', { name: 'Add period' }).click();
  await page.getByTestId('period-person').fill('Ada');
  await page.getByTestId('period-person-results').getByRole('button', { name: /^Ada/ }).click();
  await page.getByTestId('period-group').fill('Primary school friends');
  await page.getByTestId('period-from').fill('2010');
  await page.getByRole('button', { name: 'Save period' }).click();

  await expect(page.locator('section[aria-label="Primary school friends"]')).toBeVisible();
  expect(await getGroupNames(context.request)).toContain('Primary school friends');
});

test('the years of a saved period can be changed from the card', async ({ page, context }) => {
  const ada = await createPerson(context.request, treeId, 'Ada');
  await createPeriod(context.request, ada.id, 'Club friends', 2012, null);
  await openTimeline(page);
  await page.getByRole('button', { name: /^Ada, 2012 – present/ }).click();
  await page.getByTestId('edit-period-button').click();
  await page.getByTestId('period-from').fill('2009');
  await page.getByRole('checkbox', { name: 'Still in touch' }).uncheck();
  await page.getByTestId('period-to').fill('2014');
  await page.getByRole('button', { name: 'Save changes' }).click();

  await expect(page.getByTestId('edit-period-dialog')).toHaveCount(0);
  await expect(page.getByRole('button', { name: /^Ada, 2009 – 2014/ })).toBeVisible();
  const [period] = (await (await context.request.get(`${API_URL}/periods`)).json()) as { id: number }[];
  expect(period).toMatchObject({ groupName: 'Club friends', fromYear: 2009, toYear: 2014 });
  const wrong = await context.request.patch(`${API_URL}/periods/${period.id + 1000}`, { data: { groupName: 'Nobody', fromYear: 2000, toYear: null } });
  expect(wrong.status()).toBe(404);
  expect(await getGroupNames(context.request)).not.toContain('Nobody');
});

test('spacing and case variants of a group name share one group', async ({ page, context }) => {
  const ada = await createPerson(context.request, treeId, 'Ada');
  const charles = await createPerson(context.request, treeId, 'Charles');
  await createPeriod(context.request, ada.id, 'Club friends', 2012, 2015);
  await createPeriod(context.request, charles.id, '  club   FRIENDS ', 2013, null);

  await openTimeline(page);
  await expect(page.locator('section[aria-label="Club friends"]')).toHaveCount(1);
  expect((await getGroupNames(context.request)).filter((n) => /club/i.test(n))).toHaveLength(1);
});

test('renaming a group onto an existing name merges them and keeps every period', async ({ page, context }) => {
  const ada = await createPerson(context.request, treeId, 'Ada');
  const charles = await createPerson(context.request, treeId, 'Charles');
  await createPeriod(context.request, ada.id, 'Merge Alpha', 2010, 2012);
  await createPeriod(context.request, charles.id, 'Merge Beta', 2013, 2015);

  await openTimeline(page);
  const beta = page.locator('section[aria-label="Merge Beta"]');
  await beta.getByRole('button', { name: 'Rename' }).click();
  await beta.getByRole('textbox', { name: 'Group name' }).fill('merge alpha');
  await beta.getByRole('textbox', { name: 'Group name' }).press('Enter');

  await expect(page.getByRole('status').filter({ hasText: /merged/i })).toBeVisible();
  await expect(page.locator('section[aria-label="Merge Beta"]')).toHaveCount(0);
  const alpha = page.locator('section[aria-label="Merge Alpha"]');
  await expect(alpha).toContainText('2');
});

test('reordering a group with the keyboard is saved', async ({ page, context }) => {
  const ada = await createPerson(context.request, treeId, 'Ada');
  await createPeriod(context.request, ada.id, 'Order One', 2010, 2011);
  await createPeriod(context.request, ada.id, 'Order Two', 2012, 2013);

  await openTimeline(page);
  const handle = page.getByRole('button', { name: /drag to move group order two/i });
  await handle.focus();
  // Short pauses: the sortable list measures between key presses.
  await page.keyboard.press('Space');
  await page.waitForTimeout(250);
  await page.keyboard.press('ArrowUp');
  await page.waitForTimeout(350);
  await page.keyboard.press('Space');

  await expect
    .poll(async () => (await getGroupNames(context.request)).filter((n) => n.startsWith('Order')))
    .toEqual(['Order Two', 'Order One']);
});
