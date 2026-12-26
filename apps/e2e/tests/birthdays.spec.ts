import { test, expect } from '@playwright/test';
import { API_URL } from '../e2e.config';
import { clearDatabase, getContactsTreeId, loginTestUser } from './helpers';

test('upcoming birthdays are listed, and the calendar link works without signing in', async ({ page, context, playwright }) => {
  const api = context.request;
  await loginTestUser(api);
  const treeId = await clearDatabase(api);
  await api.delete(`${API_URL}/calendar/feed`);
  const inDays = (days: number) => {
    const date = new Date();
    date.setDate(date.getDate() + days);
    return { birthMonth: date.getMonth() + 1, birthDay: date.getDate() };
  };
  const contacts = await getContactsTreeId(api);
  for (const data of [
    { treeId, nickname: 'Ada', ...inDays(2) },
    { treeId: contacts, nickname: 'Coworker', ...inDays(0) },
    { treeId, nickname: 'Undated' },
  ]) expect((await api.post(`${API_URL}/persons`, { data })).ok()).toBe(true);

  await page.goto('/');
  await page.getByRole('button', { name: 'Birthdays, 2 in the next 7 days' }).click();
  const rows = page.getByTestId('birthdays-list').getByRole('button');
  await expect(rows).toHaveCount(2);
  await expect(rows.nth(0)).toContainText('Coworker');
  await expect(rows.nth(1)).toContainText('In 2 days');

  await page.getByTestId('calendar-connect').click();
  const link = await page.getByTestId('calendar-link').inputValue();
  const anonymous = await playwright.request.newContext();
  const calendar = await anonymous.get(link);
  expect(calendar.headers()['content-type']).toContain('text/calendar');
  const text = await calendar.text();
  expect(text).toContain("Ada's birthday");
  expect(text).toContain("Coworker's birthday");
  expect(text).not.toContain('Undated');

  await page.getByRole('button', { name: 'Replace link' }).click();
  await page.getByRole('dialog', { name: 'Replace the calendar link?' }).getByRole('button', { name: 'Replace link' }).click();
  await expect(page.getByTestId('calendar-link')).not.toHaveValue(link);
  expect((await anonymous.get(link)).status()).toBe(404);

  await page.getByRole('button', { name: 'Turn off' }).click();
  await page.getByRole('dialog', { name: 'Turn off the calendar link?' }).getByRole('button', { name: 'Turn off' }).click();
  await expect(page.getByTestId('calendar-connect')).toBeVisible();
  await anonymous.dispose();

  await rows.nth(1).click();
  await expect(page.getByTestId('person-card')).toContainText('Ada');
});
