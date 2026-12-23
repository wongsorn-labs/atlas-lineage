import { chromium } from '@playwright/test';
import { mkdirSync } from 'node:fs';
mkdirSync('shots', { recursive: true });
const URL = 'http://localhost:4173/';
const browser = await chromium.launch();
let bad = 0;
const check = (ok, what) => { console.log(ok ? 'PASS' : 'FAIL', what); if (!ok) bad++; };

async function open({ width, height, lang, theme, mobile = false }) {
  const context = await browser.newContext({ viewport: { width, height }, isMobile: mobile, hasTouch: mobile, deviceScaleFactor: mobile ? 2 : 1 });
  await context.addInitScript(([l, t]) => { if (!localStorage.getItem('lang')) { localStorage.setItem('lang', l); localStorage.setItem('theme', t); } }, [lang, theme]);
  const calls = [];
  await context.route('**/api/**', (r) => { calls.push(new globalThis.URL(r.request().url()).pathname); return r.fulfill({ status: 401, contentType: 'application/json', body: '{}' }); });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(URL);
  await page.waitForLoadState('networkidle');
  await page.evaluate(() => document.fonts.ready);
  return { page, calls, errors, context };
}

for (const s of [
  { name: 'desktop-th-light', width: 1440, height: 900, lang: 'th', theme: 'light' },
  { name: 'desktop-en-light', width: 1440, height: 900, lang: 'en', theme: 'light' },
  { name: 'desktop-th-dark', width: 1440, height: 900, lang: 'th', theme: 'dark' },
  { name: 'mobile-th-light', width: 390, height: 844, lang: 'th', theme: 'light', mobile: true },
  { name: 'mobile-en-dark', width: 360, height: 740, lang: 'en', theme: 'dark', mobile: true },
  { name: 'tablet-th-light', width: 820, height: 1100, lang: 'th', theme: 'light' },
]) {
  const { page, calls, errors, context } = await open(s);
  await page.screenshot({ path: `shots/${s.name}-top.png` });
  await page.screenshot({ path: `shots/${s.name}-full.jpg`, fullPage: true, type: 'jpeg', quality: 80 });
  const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  check(over <= 0, `${s.name}: no sideways scroll (${over})`);
  const demo = page.getByTestId('live-views');
  await demo.scrollIntoViewIfNeeded();
  const pills = demo.locator('button[aria-pressed]');
  for (let i = 0; i < 5; i++) {
    await pills.nth(i).click();
    await page.waitForTimeout(i === 0 ? 2500 : 300);
    await demo.screenshot({ path: `shots/${s.name}-view${i}.jpg`, type: 'jpeg', quality: 80 });
    if (i === 0 && !s.mobile) {
      const zoomed = () => demo.locator('.leaflet-tile-pane').innerHTML();
      const before = await page.evaluate(() => scrollY);
      const html = await zoomed();
      await demo.hover();
      await page.mouse.wheel(0, 300);
      await page.waitForTimeout(500);
      check((await page.evaluate(() => scrollY)) !== before, `${s.name}: wheel over the map scrolls the page`);
      check((await zoomed()).length === html.length, `${s.name}: map did not zoom`);
    }
  }
  await pills.nth(2).click();
  await demo.locator('main button, li button').nth(4).click();
  await page.waitForTimeout(300);
  await demo.screenshot({ path: `shots/${s.name}-card.jpg`, type: 'jpeg', quality: 80 });
  await demo.getByTestId('person-panel').getByRole('button').first().click();
  check(errors.length === 0, `${s.name}: no page errors ${errors.join('|')}`);
  check(calls.every((c) => c.startsWith('/api/auth/')), `${s.name}: only session calls (${[...new Set(calls)]})`);
  if (s.name === 'desktop-en-light') {
    await pills.nth(3).click();
    await page.getByRole('button', { name: 'ไทย' }).click();
    check(await demo.getByText('ชมรมวิ่ง').isVisible(), 'language switch updates the open view');
    await page.reload();
    check((await page.getByRole('heading', { level: 1 }).textContent()).includes('นึกชื่อไม่ออก'), 'language kept after reload');
    await page.getByRole('link', { name: 'ไปที่เข้าสู่ระบบ' }).click();
    await page.waitForTimeout(300);
    const box = await page.getByRole('button', { name: /Google/ }).boundingBox();
    check(box.y > 64 && box.y < 900, `closing link lands on sign-in (${Math.round(box.y)})`);
  }
  await context.close();
}
await browser.close();
process.exit(bad ? 1 : 0);
