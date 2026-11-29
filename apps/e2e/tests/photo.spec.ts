import { test, expect } from '@playwright/test';
import { clearDatabase, loginTestUser } from './helpers';
import { API_URL } from '../e2e.config';

let treeId: number;

test.beforeEach(async ({ context }) => {
  await loginTestUser(context.request);
  treeId = await clearDatabase(context.request);
});

test('a chosen photo is cropped to at most 150px and stored', async ({ page, context }) => {
  await page.goto('/');
  // Build an 800x600 PNG in the browser so no fixture file is needed.
  const pngBase64 = await page.evaluate(() => {
    const c = document.createElement('canvas');
    c.width = 800;
    c.height = 600;
    const g = c.getContext('2d')!;
    g.fillStyle = '#2a7';
    g.fillRect(0, 0, 800, 600);
    return c.toDataURL('image/png').split(',')[1];
  });

  await page.getByTestId('add-person-button').click();
  await page.getByTestId('nickname-input').fill('Ada');
  await page.getByTestId('photo-input').setInputFiles({
    name: 'photo.png',
    mimeType: 'image/png',
    buffer: Buffer.from(pngBase64, 'base64'),
  });
  await page.getByTestId('photo-cropper').waitFor();
  await page.getByTestId('photo-confirm').click();
  await expect(page.getByTestId('photo-preview')).toBeVisible();
  await page.getByRole('button', { name: /add person/i }).click();

  // Read it back through the API: a JPEG data URL, decrypted from the database.
  await expect
    .poll(async () => {
      const persons = (await (await context.request.get(`${API_URL}/persons?treeId=${treeId}`)).json()) as { photo: string | null }[];
      return persons[0]?.photo?.slice(0, 23) ?? null;
    })
    .toBe('data:image/jpeg;base64,');

  const photo = ((await (await context.request.get(`${API_URL}/persons?treeId=${treeId}`)).json()) as { photo: string }[])[0].photo;
  const size = await page.evaluate(
    (src) => new Promise<[number, number]>((resolve) => {
      const img = new Image();
      img.onload = () => resolve([img.naturalWidth, img.naturalHeight]);
      img.src = src;
    }),
    photo,
  );
  expect(size[0]).toBeLessThanOrEqual(150);
  expect(size[1]).toBeLessThanOrEqual(150);
});

test('the API refuses a photo that is not an image data URL', async ({ context }) => {
  const res = await context.request.post(`${API_URL}/persons`, {
    data: { treeId, nickname: 'Ada', photo: 'data:text/html;base64,PGgxPg==' },
  });
  expect(res.status()).toBe(400);
});
