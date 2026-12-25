import { expect } from '@playwright/test';
import type { APIRequestContext, Page } from '@playwright/test';
import { API_URL, E2E_TEST_EMAIL, E2E_TEST_PASSWORD } from '../e2e.config';

// The person card opens in a side panel when a person is selected, so there is
// one "person-card" on screen at a time. Scoping through it keeps the action
// test ids unambiguous.
export function personCard(page: Page, name: string) {
  return page.getByTestId('person-card').filter({ hasText: name });
}

/**
 * Opens the card's "more" menu, which holds the delete actions. The production
 * suite also runs this against the deployed build, where a version before the
 * menu still shows those actions on the card, so a card without one is fine.
 */
export async function openCardMenu(page: Page, name: string): Promise<boolean> {
  const more = personCard(page, name).getByTestId('person-more-button');
  if (!(await more.isVisible())) return false;
  await more.click();
  return true;
}

/** Shows the remove button beside each relationship on the card. */
export async function showRelationshipRemoval(page: Page, name: string) {
  if (await openCardMenu(page, name)) await page.getByTestId('remove-relationships-item').click();
}

export async function loginTestUser(request: APIRequestContext) {
  const res = await request.post(`${API_URL}/auth/login`, {
    data: { email: E2E_TEST_EMAIL, password: E2E_TEST_PASSWORD },
  });
  if (!res.ok()) {
    throw new Error(`Test login failed: ${res.status()} ${await res.text()}`);
  }
}

/**
 * The tree the test user works in. Trees are per user now (there is no shared
 * pre-seeded tree), so use the user's first tree, creating one if there is none.
 */
export async function getTestTreeId(request: APIRequestContext): Promise<number> {
  const trees = (await (await request.get(`${API_URL}/trees`)).json()) as { id: number }[];
  if (trees.length > 0) return trees[0].id;
  const created = await request.post(`${API_URL}/trees`, { data: { name: 'E2E tree' } });
  expect(created.ok()).toBe(true);
  return (await created.json()).id;
}

export async function getContactsTreeId(request: APIRequestContext): Promise<number> {
  return ((await (await request.get(`${API_URL}/auth/me`)).json()) as { contactsTreeId: number }).contactsTreeId;
}

/** Empties the test user's trees, contacts and timeline, and returns the id of the tree they work in. */
export async function clearDatabase(request: APIRequestContext): Promise<number> {
  const treeId = await getTestTreeId(request);
  const trees = (await (await request.get(`${API_URL}/trees`)).json()) as { id: number }[];
  for (const id of [...trees.map((tree) => tree.id), await getContactsTreeId(request)]) {
    // Relationships and periods go with their people.
    const persons = await (await request.get(`${API_URL}/persons?treeId=${id}`)).json();
    for (const p of persons) {
      await request.delete(`${API_URL}/persons/${p.id}?treeId=${id}`);
    }
  }
  // Groups outlive their people but can only be deleted once empty, which they are now.
  const groups = await (await request.get(`${API_URL}/groups`)).json();
  for (const g of groups) {
    await request.delete(`${API_URL}/groups/${g.id}`);
  }
  return treeId;
}

export async function createPerson(request: APIRequestContext, treeId: number, nickname: string) {
  const res = await request.post(`${API_URL}/persons`, { data: { treeId, nickname } });
  expect(res.ok()).toBe(true);
  return (await res.json()) as { id: number };
}

/** Finds a person with the top-bar search and opens their card in the side panel. */
export async function selectPerson(page: Page, nickname: string) {
  const search = page.locator('[data-testid="person-search"]:visible');
  await search.fill(nickname);
  await page
    .getByTestId('person-search-results')
    .getByRole('button', { name: nickname, exact: true })
    .click();
  await expect(page.getByTestId('person-panel')).toBeVisible();
}

export async function createPeriod(
  request: APIRequestContext,
  personId: number,
  groupName: string,
  fromYear: number,
  toYear: number | null = null,
) {
  const res = await request.post(`${API_URL}/periods`, { data: { personId, groupName, fromYear, toYear } });
  expect(res.ok()).toBe(true);
}

export async function getGroupNames(request: APIRequestContext): Promise<string[]> {
  const groups = (await (await request.get(`${API_URL}/groups`)).json()) as { name: string }[];
  return groups.map((g) => g.name);
}

export async function openTimeline(page: Page) {
  await page.goto('/');
  await page.getByRole('button', { name: /timeline/i }).click();
  await expect(page.getByTestId('timeline-view')).toBeVisible();
}
