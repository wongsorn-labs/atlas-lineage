import { test, expect, request as playwrightRequest } from '@playwright/test';
import type { APIRequestContext } from '@playwright/test';
import { API_URL, E2E_TEST_PASSWORD } from '../e2e.config';
import {
  clearDatabase, createPeriod, createPerson, getContactsTreeId, loginTestUser, openCardMenu, openTimeline, personCard, selectPerson,
} from './helpers';

let treeId: number;

test.beforeEach(async ({ context }) => {
  await loginTestUser(context.request);
  treeId = await clearDatabase(context.request);
});

type Period = { personId: number; groupName: string; fromYear: number };
const getPeriods = async (request: APIRequestContext) =>
  (await (await request.get(`${API_URL}/periods`)).json()) as Period[];
const namesIn = async (request: APIRequestContext, id: number) =>
  ((await (await request.get(`${API_URL}/persons?treeId=${id}`)).json()) as { nickname: string }[]).map((p) => p.nickname);

async function createFamily(request: APIRequestContext, name: string) {
  return ((await (await request.post(`${API_URL}/trees`, { data: { name } })).json()) as { id: number }).id;
}

test('one timeline holds coworkers from another family and from no family, and neither joins the open one', async ({ page, context }) => {
  await createPerson(context.request, treeId, 'Ada');
  const otherFamily = await createFamily(context.request, 'Srisuk family');
  await createPerson(context.request, otherFamily, 'Beam');

  await openTimeline(page);
  await page.getByRole('button', { name: 'Add period' }).click();
  await page.getByTestId('period-person').fill('Beam');
  await page.getByTestId('period-person-results').getByRole('button', { name: /Beam.*Srisuk family/ }).click();
  await page.getByTestId('period-group').fill('Coworkers');
  await page.getByTestId('period-from').fill('2018');
  await page.getByRole('button', { name: 'Save period' }).click();

  // The group stays filled in, so the next coworker needs only a name and a year.
  await page.getByTestId('period-person').fill('Win');
  await page.getByTestId('period-new-contact').click();
  await page.getByTestId('period-from').fill('2020');
  await page.getByRole('button', { name: 'Save period' }).click();
  await expect(page.getByTestId('period-person')).toBeVisible();
  await page.keyboard.press('Escape');

  const lane = page.locator('section[aria-label="Coworkers"]');
  await expect(lane.getByRole('button', { name: /^Beam, .*Srisuk family$/ })).toBeVisible();
  const win = lane.getByRole('button', { name: /^Win, .*Contact$/ });
  await expect(win).toBeVisible();

  await win.click();
  await expect(personCard(page, 'Win').getByTestId('person-origin')).toHaveText('Contact');
  await expect(personCard(page, 'Win').getByTestId('add-relationship-button')).toHaveCount(0);

  expect(await namesIn(context.request, treeId)).toEqual(['Ada']);
  expect(await namesIn(context.request, otherFamily)).toEqual(['Beam']);
  expect(await namesIn(context.request, await getContactsTreeId(context.request))).toEqual(['Win']);

  // The people view lists the open family until contacts are asked for.
  await page.getByRole('button', { name: /^people/i }).click();
  await expect(page.getByTestId('people-list').getByRole('button')).toHaveCount(1);
  await page.getByTestId('people-scope').getByRole('button', { name: 'Contacts' }).click();
  await expect(page.getByTestId('people-list').getByRole('button', { name: 'Win' })).toBeVisible();
});

test('a coworker moves out of the family to contacts, then to a family of their own, keeping details and periods', async ({ page, context }) => {
  const field = await context.request.post(`${API_URL}/field-definitions?treeId=${treeId}`, { data: { label: 'Work' } });
  const { id: fieldId, key } = (await field.json()) as { id: number; key: string };
  const created = await context.request.post(`${API_URL}/persons`, {
    data: { treeId, nickname: 'Win', name: 'Winai Srisuk', notes: 'Likes tea', attributes: { [key]: 'Siam Bank' } },
  });
  const { id } = (await created.json()) as { id: number };
  await createPeriod(context.request, id, 'Coworkers', 2015);

  await page.goto('/');
  await selectPerson(page, 'Win');
  await openCardMenu(page, 'Win');
  await page.getByTestId('move-person-button').click();
  await page.getByTestId('move-submit').click();

  const card = personCard(page, 'Win');
  await expect(card.getByTestId('person-origin')).toHaveText('Contact');
  await expect(card).toContainText('Siam Bank');
  await expect(card).toContainText('Coworkers');
  expect(await namesIn(context.request, treeId)).toEqual([]);

  await openCardMenu(page, 'Win');
  await page.getByTestId('move-person-button').click();
  // An earlier run may have left a family with this surname; the choice here is a new one.
  await page.getByTestId('move-target').selectOption('new');
  await expect(page.getByTestId('move-new-name')).toHaveValue('Srisuk family');
  await page.getByTestId('move-submit').click();
  await expect(card.getByTestId('person-origin')).toContainText('Srisuk family');

  await card.getByRole('button', { name: 'Open this tree' }).click();
  await expect(page.getByTestId('tree-select')).toContainText('Srisuk family');
  await expect(card).toContainText('Winai Srisuk');
  await expect(card).toContainText('Siam Bank');
  await expect(card).toContainText('Likes tea');
  await expect(card.getByTestId('add-relationship-button')).toBeVisible();
  expect(await getPeriods(context.request)).toEqual([expect.objectContaining({ personId: id, groupName: 'Coworkers', fromYear: 2015 })]);

  await context.request.delete(`${API_URL}/field-definitions/${fieldId}?treeId=${treeId}`);
});

test('a timeline and contacts are private, and follow what the user may see', async ({ context }) => {
  const owner = context.request;
  const field = (await (
    await owner.post(`${API_URL}/field-definitions?treeId=${treeId}`, { data: { label: 'Salary', visibility: 'restricted' } })
  ).json()) as { id: number; key: string };
  const ada = (await (
    await owner.post(`${API_URL}/persons`, { data: { treeId, nickname: 'Ada', attributes: { [field.key]: 'secret' } } })
  ).json()) as { id: number };
  const contacts = await getContactsTreeId(owner);
  const win = await createPerson(owner, contacts, 'Win');
  await createPeriod(owner, ada.id, 'School', 2001);
  await createPeriod(owner, win.id, 'Coworkers', 2015);

  const email = `viewer-${Date.now()}@atlaslineage.test`;
  await owner.post(`${API_URL}/trees/${treeId}/invitations`, { data: { email, role: 'viewer' } });
  const viewer = await playwrightRequest.newContext();
  expect((await viewer.post(`${API_URL}/auth/login`, { data: { email, password: E2E_TEST_PASSWORD } })).ok()).toBe(true);
  const status = async (sent: Promise<{ status(): number }>) => (await sent).status();

  // The viewer sees Ada but not the owner's timeline, contacts or restricted field.
  expect(await getPeriods(viewer)).toEqual([]);
  const people = (await (await viewer.get(`${API_URL}/timeline/people`)).json()) as { id: number; attributes: object }[];
  expect(people).toEqual([expect.objectContaining({ id: ada.id, isContact: false, attributes: {} })]);
  expect(await status(viewer.get(`${API_URL}/persons?treeId=${contacts}`))).toBe(404);
  expect(await status(viewer.post(`${API_URL}/periods`, { data: { personId: win.id, groupName: 'X', fromYear: 2000 } }))).toBe(404);
  expect(await status(viewer.post(`${API_URL}/persons/${ada.id}/move-to-contacts?treeId=${treeId}`))).toBe(403);

  // They may still put Ada on their own timeline, and lose sight of it with the family.
  await createPeriod(viewer, ada.id, 'School', 2005);
  expect(await getPeriods(viewer)).toEqual([expect.objectContaining({ personId: ada.id, fromYear: 2005 })]);
  expect(await getPeriods(owner)).toHaveLength(2);
  const { id: viewerId } = (await (await viewer.get(`${API_URL}/auth/me`)).json()) as { id: string };
  expect((await owner.delete(`${API_URL}/trees/${treeId}/members/${viewerId}`)).ok()).toBe(true);
  expect(await getPeriods(viewer)).toEqual([]);
  const [group] = (await (await viewer.get(`${API_URL}/groups`)).json()) as { id: number }[];
  expect(await status(viewer.delete(`${API_URL}/groups/${group.id}`))).toBe(409);
  await owner.post(`${API_URL}/trees/${treeId}/members`, { data: { userId: viewerId, role: 'viewer' } });
  expect(await getPeriods(viewer)).toHaveLength(1);
  await owner.delete(`${API_URL}/trees/${treeId}/members/${viewerId}`);
  await viewer.dispose();

  // Contacts are not a family.
  expect(((await (await owner.get(`${API_URL}/trees`)).json()) as { id: number }[]).map((t) => t.id)).not.toContain(contacts);
  expect(await status(owner.delete(`${API_URL}/trees/${contacts}`))).toBe(400);
  expect(await status(owner.post(`${API_URL}/trees/${contacts}/invitations`, { data: { email, role: 'viewer' } }))).toBe(400);
  expect(await status(owner.post(`${API_URL}/trees/${contacts}/person-links`, { data: { personId: ada.id } }))).toBe(400);
  expect(await status(owner.post(`${API_URL}/trees/${treeId}/person-links`, { data: { personId: win.id } }))).toBe(404);
  expect(await status(owner.patch(`${API_URL}/auth/profile`, { data: { primaryTreeId: contacts } }))).toBe(400);
  const eve = await createPerson(owner, treeId, 'Eve');
  expect(await status(owner.post(`${API_URL}/relationships`, {
    data: { treeId: contacts, personId: win.id, relatedPersonId: win.id, type: 'sibling' },
  }))).toBe(400);

  // Someone with a relationship is part of the lineage and stays.
  await owner.post(`${API_URL}/relationships`, { data: { treeId, personId: ada.id, relatedPersonId: eve.id, type: 'parent' } });
  expect(await status(owner.post(`${API_URL}/persons/${eve.id}/move-to-contacts?treeId=${treeId}`))).toBe(409);
  await owner.delete(`${API_URL}/field-definitions/${field.id}?treeId=${treeId}`);
});
