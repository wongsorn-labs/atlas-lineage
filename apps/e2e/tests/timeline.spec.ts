import { test, expect } from '@playwright/test';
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
  await page.getByTestId('period-person').selectOption({ label: 'Ada' });
  await page.getByTestId('period-group').fill('Primary school friends');
  await page.getByTestId('period-from').fill('2010');
  await page.getByRole('button', { name: 'Save period' }).click();

  await expect(page.locator('section[aria-label="Primary school friends"]')).toBeVisible();
  expect(await getGroupNames(context.request, treeId)).toContain('Primary school friends');
});

test('spacing and case variants of a group name share one group', async ({ page, context }) => {
  const ada = await createPerson(context.request, treeId, 'Ada');
  const charles = await createPerson(context.request, treeId, 'Charles');
  await createPeriod(context.request, treeId, ada.id, 'Club friends', 2012, 2015);
  await createPeriod(context.request, treeId, charles.id, '  club   FRIENDS ', 2013, null);

  await openTimeline(page);
  await expect(page.locator('section[aria-label="Club friends"]')).toHaveCount(1);
  expect((await getGroupNames(context.request, treeId)).filter((n) => /club/i.test(n))).toHaveLength(1);
});

test('renaming a group onto an existing name merges them and keeps every period', async ({ page, context }) => {
  const ada = await createPerson(context.request, treeId, 'Ada');
  const charles = await createPerson(context.request, treeId, 'Charles');
  await createPeriod(context.request, treeId, ada.id, 'Merge Alpha', 2010, 2012);
  await createPeriod(context.request, treeId, charles.id, 'Merge Beta', 2013, 2015);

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
  await createPeriod(context.request, treeId, ada.id, 'Order One', 2010, 2011);
  await createPeriod(context.request, treeId, ada.id, 'Order Two', 2012, 2013);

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
    .poll(async () => (await getGroupNames(context.request, treeId)).filter((n) => n.startsWith('Order')))
    .toEqual(['Order Two', 'Order One']);
});

test('guide lines — density can be changed and is remembered', async ({ page, context }) => {
  const ada = await createPerson(context.request, treeId, 'Ada');
  await createPeriod(context.request, treeId, ada.id, 'Club friends', 2008, 2022);
  await openTimeline(page);

  const verticalGuides = page.getByTestId('timeline-guides').locator('span.border-l');
  const select = page.getByTestId('timeline-guides-select');
  const decades = await verticalGuides.count();

  await select.selectOption('year');
  expect(await verticalGuides.count()).toBeGreaterThan(decades);

  await select.selectOption('off');
  await expect(verticalGuides).toHaveCount(0);

  // A reload opens the default view, so go back to the timeline.
  await openTimeline(page);
  await expect(page.getByTestId('timeline-guides-select')).toHaveValue('off');
});
