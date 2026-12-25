import { test, expect } from './fixtures';

// The first four tests talk to the real prod API with no mocks. Production
// only offers Google sign-in, so the sign-out test uses the mocked session.

test('the API is up', async ({ request }) => {
  const res = await request.get('/api/health');
  expect(res.status()).toBe(200);
  expect(await res.json()).toMatchObject({ status: 'ok' });
});

test('production serves the commit that was just deployed', async ({ request }) => {
  const expected = process.env.EXPECTED_COMMIT;
  test.skip(!expected, 'only runs after a deployment');
  test.setTimeout(90_000);
  await expect
    .poll(async () => (await (await request.get('/api/health')).json()).commit, { timeout: 60_000 })
    .toBe(expected!.slice(0, 7));
});

test('unauthenticated visitor sees the login page', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('button', { name: /continue with google/i })).toBeVisible();
  await expect(page.getByTestId('add-person-button')).not.toBeVisible();
});

test('the API refuses anonymous reads', async ({ request }) => {
  const res = await request.get('/api/trees');
  expect(res.status()).toBe(401);
});

test('sign out clears the session and returns to the login page', async ({ signedInPage: page }) => {
  // Sign out lives in the user menu.
  await page.getByTestId('user-menu-button').click();
  await page.getByRole('button', { name: /sign out/i }).click();
  await expect(page.getByRole('button', { name: /continue with google/i })).toBeVisible();
});
