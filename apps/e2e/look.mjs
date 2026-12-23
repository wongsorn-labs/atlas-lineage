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

// Contrast of the selected tab's text on its pill, measured from painted colours.
const contrast = (loc, under) => loc.evaluate((el, under) => {
  const ctx = Object.assign(document.createElement('canvas'), { width: 1, height: 1 }).getContext('2d', { willReadFrequently: true });
  const lum = (c) => { ctx.fillStyle = c; ctx.fillRect(0, 0, 1, 1); const [r, g, b] = [...ctx.getImageData(0, 0, 1, 1).data].map((v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
  const st = getComputedStyle(el); const [a, b] = (under ? [lum(st.fill), lum(getComputedStyle(el.parentElement.querySelector(under)).fill)] : [lum(st.color), lum(st.backgroundColor)]).sort((x, y) => y - x);
  return (a + 0.05) / (b + 0.05);
}, under);
const now = '2026-01-01T00:00:00.000Z';
const person = (id, nickname, name, gender, birthYear) => ({ id, treeId: 1, name, nickname, gender, birthYear, attributes: {}, photo: null, birthMonth: null, birthDay: null, birthTime: null, deathYear: null, deathMonth: null, deathDay: null, deathTime: null, birthLat: 13.7 + id, birthLng: 100.5, birthPlace: null, notes: null, createdAt: now, updatedAt: now });
const people = [person(1, 'ต้น', 'ธนา ใจดี', 'male', 1993), person(2, 'ป้อม', 'วีระ ใจดี', 'male', 1965), person(3, 'นิด', 'นิดา ใจดี', 'female', 1968)];
const answers = {
  '/api/auth/me': { id: 'u', email: 'sample@example.com', defaultCountry: 'THA', primaryTreeId: null },
  '/api/trees': [{ id: 1, name: 'ตัวอย่าง', description: null, ownerId: 'u', deletedAt: null, createdAt: now, updatedAt: now, role: 'owner' }],
  '/api/persons': people,
  '/api/relationships': [{ id: 1, treeId: 1, personId: 2, relatedPersonId: 1, type: 'parent', side: 'paternal', createdAt: now }, { id: 2, treeId: 1, personId: 3, relatedPersonId: 1, type: 'parent', side: 'maternal', createdAt: now }, { id: 3, treeId: 1, personId: 2, relatedPersonId: 3, type: 'spouse', side: null, createdAt: now }],
  '/api/relationships/hierarchy': [{ personId: 1, generation: 0, role: 'self', label: 'ตัวเอง', ...people[0] }, { personId: 2, generation: -1, role: 'parent', label: 'พ่อ', ...people[1] }],
};
for (const theme of ['light', 'dark']) for (const [where, signedIn] of [['home', false], ['app', true]]) {
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  await context.addInitScript((t) => { localStorage.setItem('lang', 'th'); localStorage.setItem('theme', t); }, theme);
  await context.route('**/api/**', (r) => { const path = new globalThis.URL(r.request().url()).pathname; return signedIn ? r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(answers[path] ?? []) }) : r.fulfill({ status: 401, contentType: 'application/json', body: '{}' }); });
  const page = await context.newPage();
  await page.goto(URL);
  const root = signedIn ? page.locator('main') : page.getByTestId('live-views');
  const pills = root.locator('button[aria-pressed]');
  await pills.first().waitFor();
  for (let i = 0; i < 5; i++) {
    await pills.nth(i).click();
    await page.mouse.move(0, 0);
    await page.waitForTimeout(300);
    const c = await contrast(pills.nth(i));
    check(c >= 4.5, `${where} ${theme} tab ${i}: contrast ${c.toFixed(2)}`);
  }
  await pills.nth(1).click();
  await page.waitForTimeout(400);
  const heart = await contrast(root.locator('text', { hasText: '♥' }).first(), 'circle');
  check(heart >= 4.5, `${where} ${theme} chart heart: contrast ${heart.toFixed(2)}`);
  if (signedIn) {
    const fab = await contrast(page.getByTestId('add-person-button'));
    check(fab >= 4.5, `${where} ${theme} add-person button: contrast ${fab.toFixed(2)}`);
  }
  if (signedIn) await page.screenshot({ path: `shots/app-${theme}.png` });
  await context.close();
}
await browser.close();
process.exit(bad ? 1 : 0);
