import fs from 'node:fs';
import { chromium } from 'playwright-core';

const BASE = (process.argv[2] || 'http://127.0.0.1:3001').replace(/\/$/, '');
const OUT = 'screenshots/mobile';
fs.mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch({ channel: 'msedge', headless: true });
const context = await browser.newContext({
  viewport: { width: 390, height: 844 },
  locale: 'ru-RU',
  timezoneId: 'Europe/Moscow',
  isMobile: true,
  hasTouch: true,
  deviceScaleFactor: 2,
});
const page = await context.newPage();
const errors = [];
page.on('pageerror', (error) => errors.push(`pageerror: ${error.message}`));
page.on('console', (message) => {
  if (message.type() === 'error') errors.push(`console: ${message.text()}`);
});

const metrics = async (label) => {
  const data = await page.evaluate(() => {
    const doc = document.documentElement;
    const modal = document.querySelector('.modal');
    const rect = modal?.getBoundingClientRect();
    return {
      viewport: { w: window.innerWidth, h: window.innerHeight },
      document: { scrollWidth: doc.scrollWidth, clientWidth: doc.clientWidth, scrollHeight: doc.scrollHeight },
      bodyScrollWidth: document.body.scrollWidth,
      modal: rect
        ? { left: Math.round(rect.left), right: Math.round(rect.right), top: Math.round(rect.top), bottom: Math.round(rect.bottom), width: Math.round(rect.width) }
        : null,
      footerVisible: (() => {
        const foot = document.querySelector('.modal__foot');
        if (!foot) return null;
        const r = foot.getBoundingClientRect();
        return r.top >= 0 && r.bottom <= window.innerHeight + 1;
      })(),
    };
  });
  console.log(`\n[${label}]`, JSON.stringify(data, null, 2));
  return data;
};

const shot = async (name) => {
  await page.screenshot({ path: `${OUT}/${name}.png` });
  console.log(`  → ${OUT}/${name}.png`);
};

console.log(`\nMobile audit → ${BASE}\n`);
await page.goto(BASE, { waitUntil: 'domcontentloaded' });
await page.locator('.auth-card').waitFor({ timeout: 15000 });
await page.waitForTimeout(700);
await shot('m01-auth');
await metrics('auth');

await page.getByRole('button', { name: 'Войти в демо-аккаунт' }).click();
await page.locator('.map-head').waitFor({ timeout: 20000 });
await page.waitForTimeout(4500);
await shot('m02-map');
await metrics('map');

await page.locator('.map-switcher__btn').click();
await page.waitForTimeout(400);
await shot('m03-maps-menu');
await metrics('maps-menu');
await page.keyboard.press('Escape');

await page.locator('.view-switch button', { hasText: 'Список' }).click();
await page.waitForTimeout(1800);
await shot('m04-list');
await metrics('list');

await page.locator('.view-switch button', { hasText: 'Карта' }).click();
await page.waitForTimeout(800);
await page.locator('.map-fab').click();
await page.locator('.place-editor').waitFor({ timeout: 10000 });
await page.waitForTimeout(1000);
await shot('m05-editor');
await metrics('editor');
await page.keyboard.press('Escape');

await page.locator('.map-head__actions .icon-btn--accent').click();
await page.locator('.share-code').waitFor({ timeout: 10000 });
await page.waitForTimeout(500);
await shot('m06-share');
await metrics('share');
await page.keyboard.press('Escape');

await page.locator('.map-head__actions .icon-btn:not(.icon-btn--accent)').click();
await page.locator('.map-editor').waitFor({ timeout: 10000 });
await page.waitForTimeout(500);
await shot('m07-settings');
await metrics('settings');
await page.keyboard.press('Escape');

await page.setViewportSize({ width: 320, height: 700 });
await page.waitForTimeout(800);
await page.reload({ waitUntil: 'domcontentloaded' });
await page.locator('.map-head').waitFor({ timeout: 20000 });
await page.waitForTimeout(3000);
await shot('m08-map-320');
await metrics('map-320');

await page.locator('.map-fab').click();
await page.locator('.place-editor').waitFor({ timeout: 10000 });
await page.waitForTimeout(800);
await shot('m09-editor-320');
await metrics('editor-320');

console.log(errors.length ? `\nBrowser errors:\n${errors.join('\n')}\n` : '\nNo browser console errors.\n');
await browser.close();
