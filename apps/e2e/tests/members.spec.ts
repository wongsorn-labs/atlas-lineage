import { test, expect, request as playwrightRequest } from '@playwright/test';
import { API_URL, E2E_TEST_EMAIL, E2E_TEST_PASSWORD } from '../e2e.config';
import { getTestTreeId, loginTestUser } from './helpers';

let treeId: number;

test.beforeEach(async ({ context }) => {
  await loginTestUser(context.request);
  treeId = await getTestTreeId(context.request);
});

async function openMembers(page: import('@playwright/test').Page) {
  await page.goto('/');
  await page.getByTestId('user-menu-button').click();
  await page.getByTestId('members-button').click();
}

test('an owner invites a relative by email, who joins on first sign-in and can be managed', async ({ page }) => {
  // The mock auth server creates the invited user with the test password.
  const invitee = `relative-${Date.now()}@atlaslineage.test`;

  await openMembers(page);
  await page.getByTestId('invite-email-input').fill(invitee);
  await page.getByTestId('invite-role-select').click();
  await page.getByRole('option', { name: 'Editor' }).click();
  await page.getByTestId('invite-submit').click();
  await expect(page.getByTestId('invite-outcome')).toContainText(`Invitation sent to ${invitee}`);
  await expect(page.getByTestId('invitation-row').filter({ hasText: invitee })).toBeVisible();

  // The invitee signs in for the first time and lands in the family's tree.
  const inviteeRequest = await playwrightRequest.newContext();
  const login = await inviteeRequest.post(`${API_URL}/auth/login`, { data: { email: invitee, password: E2E_TEST_PASSWORD } });
  expect(login.ok()).toBe(true);
  const trees = (await (await inviteeRequest.get(`${API_URL}/trees`)).json()) as { id: number; role: string }[];
  expect(trees).toEqual([expect.objectContaining({ id: treeId, role: 'editor' })]);
  await inviteeRequest.dispose();

  // Back in the owner's panel the invitation has become a member.
  await page.reload();
  await page.getByTestId('user-menu-button').click();
  await page.getByTestId('members-button').click();
  const row = page.getByTestId('member-row').filter({ hasText: invitee });
  await expect(row).toBeVisible();
  await expect(page.getByTestId('invitation-row').filter({ hasText: invitee })).toHaveCount(0);

  await row.getByRole('combobox', { name: `Role for ${invitee}` }).click();
  await page.getByRole('option', { name: 'Viewer' }).click();
  await expect(row.getByRole('combobox')).toContainText('Viewer');

  await row.getByTestId('remove-member-button').click();
  await page.getByRole('button', { name: 'Remove', exact: true }).click();
  await expect(row).toHaveCount(0);
});

test('inviting someone who is already a member says so', async ({ page }) => {
  await openMembers(page);
  await expect(page.getByTestId('member-row').filter({ hasText: E2E_TEST_EMAIL })).toContainText('(you)');

  await page.getByTestId('invite-email-input').fill(E2E_TEST_EMAIL.toUpperCase());
  await page.getByTestId('invite-submit').click();
  await expect(page.getByTestId('invite-outcome')).toContainText('already a member');
});

test('an invitation can be cancelled before it is used', async ({ page }) => {
  const invitee = `cancelled-${Date.now()}@atlaslineage.test`;

  await openMembers(page);
  await page.getByTestId('invite-email-input').fill(invitee);
  await page.getByTestId('invite-submit').click();
  const invitation = page.getByTestId('invitation-row').filter({ hasText: invitee });
  await expect(invitation).toBeVisible();

  await invitation.getByTestId('cancel-invitation-button').click();
  await expect(invitation).toHaveCount(0);
});
