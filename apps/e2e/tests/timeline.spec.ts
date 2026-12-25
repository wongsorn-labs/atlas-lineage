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

test('a subgroup takes people from its group, and both find them in the people view', async ({ page, context }) => {
  const ada = await createPerson(context.request, treeId, 'Ada');
  const charles = await createPerson(context.request, treeId, 'Charles');
  await createPeriod(context.request, ada.id, 'Acme', 2020, null);
  await createPeriod(context.request, charles.id, 'Acme', 2021, null);

  await openTimeline(page);
  await page.getByRole('button', { name: 'More options for group Acme' }).click();
  await page.getByRole('menuitem', { name: 'Add subgroup' }).click();
  await page.getByTestId('subgroup-name').fill('Echo');
  await page.getByRole('checkbox', { name: /Ada/ }).check();
  await page.getByRole('button', { name: 'Create subgroup' }).click();
  const echo = page.locator('section[aria-label="Acme"] section[aria-label="Echo"]');
  await expect(echo.getByRole('button', { name: /^Ada, / })).toBeVisible();
  await expect(echo.getByRole('button', { name: /^Charles, / })).toHaveCount(0);

  await page.getByRole('button', { name: /people/i }).first().click();
  const list = page.getByTestId('people-list');
  await expect(list.getByRole('button', { name: 'Ada' })).toContainText('Acme › Echo');
  for (const [group, count] of [['Acme', 2], ['Echo', 1]] as const) {
    await page.getByTestId('people-group-filter').click();
    await page.getByRole('option', { name: group, exact: true }).click();
    await expect(list.getByRole('listitem')).toHaveCount(count);
  }
});

test('merging a group into its own subgroup, or a subgroup, never nests two deep', async ({ context }) => {
  const request = context.request;
  const ada = await createPerson(request, treeId, 'Ada');
  for (const name of ['Acme', 'Beta']) await createPeriod(request, ada.id, name, 2020, null);
  const read = async () => (await (await request.get(`${API_URL}/groups`)).json()) as { id: number; name: string; parentId: number | null }[];
  const idOf = async (name: string) => (await read()).find((g) => g.name === name)!.id;
  const add = async (name: string, parent: string) =>
    expect((await request.post(`${API_URL}/groups`, { data: { name, parentId: await idOf(parent) } })).status()).toBe(201);
  const rename = async (name: string, to: string) =>
    expect(await (await request.patch(`${API_URL}/groups/${await idOf(name)}`, { data: { name: to } })).json()).toMatchObject({ merged: true });
  const parents = async () => {
    const groups = await read();
    return Object.fromEntries(groups.map((g) => [g.name, groups.find((p) => p.id === g.parentId)?.name ?? null]));
  };
  await add('Echo', 'Acme');
  await add('Foxtrot', 'Acme');
  await add('Golf', 'Beta');

  await rename('Beta', 'Echo');
  expect(await parents()).toEqual({ Acme: null, Echo: 'Acme', Foxtrot: 'Acme', Golf: 'Acme' });
  await rename('Acme', 'Echo');
  expect(await parents()).toEqual({ Echo: null, Foxtrot: 'Echo', Golf: 'Echo' });
  const periods = (await (await request.get(`${API_URL}/periods`)).json()) as { groupName: string }[];
  expect(periods.map((p) => p.groupName)).toEqual(['Echo', 'Echo']);
});
