import { test, expect, devices, type Page } from '@playwright/test';
import { clearDatabase, createPerson, loginTestUser } from './helpers';

const { viewport, hasTouch, isMobile } = devices['Pixel 7'];
test.use({ viewport, hasTouch, isMobile });

/** Drags one finger up the screen with real touch input. */
async function dragUp(page: Page, x: number, fromY: number, distance: number) {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y: fromY }] });
  for (let moved = 20; moved <= distance; moved += 20) {
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y: fromY - moved }] });
  }
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  // Let any momentum finish.
  await page.evaluate(async () => {
    for (let last = NaN; last !== window.scrollY; ) {
      last = window.scrollY;
      await new Promise((resolve) => setTimeout(resolve, 250));
    }
  });
}

test('the page behind a dialog does not move, and the dialog still scrolls', async ({ page, context }) => {
  await loginTestUser(context.request);
  await createPerson(context.request, await clearDatabase(context.request), 'Ada');
  await page.goto('/');
  // iOS Safari can move the page despite `overflow: hidden`; Chromium cannot, so make it possible here.
  await page.addStyleTag({ content: 'html, body { overflow: visible !important; } body { height: 200vh !important; }' });
  const pageTop = () => page.evaluate(() => window.scrollY);

  // Without a dialog the page moves, which shows that the drag is a real one.
  await dragUp(page, 200, 60, 40);
  expect(await pageTop()).toBeGreaterThan(0);
  await page.evaluate(() => window.scrollTo(0, 0));

  await page.getByTestId('add-person-button-mobile').click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  await dialog.getByRole('button', { name: /work and contact/i }).click();
  await dialog.getByRole('button', { name: /birth and death/i }).click();
  const dialogTop = () => dialog.evaluate((el) => el.scrollTop);
  const box = (await dialog.boundingBox())!;

  await dragUp(page, 4, 600, 400); // the dimmed strip beside the dialog
  expect(await pageTop()).toBe(0);

  await dragUp(page, 200, box.y + box.height * 0.6, 200);
  expect(await dialogTop()).toBeGreaterThan(0);
  await dialog.evaluate((el) => el.scrollTo(0, el.scrollHeight));
  await dragUp(page, 200, box.y + box.height * 0.6, 200); // past its end
  expect(await pageTop()).toBe(0);

  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await dragUp(page, 200, 60, 40);
  expect(await pageTop()).toBeGreaterThan(0);
});
