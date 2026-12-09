import fs from 'node:fs';
import { chromium } from 'playwright-core';

const BASE = (process.argv[2] || 'http://127.0.0.1:3001').replace(/\/$/, '');
const OUT = 'screenshots';
fs.mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch({ channel: 'msedge', headless: true });
const context = await browser.newContext({
  viewport: { width: 1440, height: 940 },
  deviceScaleFactor: 1,
  locale: 'ru-RU',
  timezoneId: 'Europe/Moscow',
});
const page = await context.newPage();
const errors = [];
page.on('pageerror', (error) => errors.push(`pageerror: ${error.message}`));
page.on('console', (message) => {
  if (message.type() === 'error') errors.push(`console: ${message.text()}`);
});

const shot = async (name) => {
  await page.screenshot({ path: `${OUT}/${name}.png`, fullPage: false });
  console.log(`  → ${OUT}/${name}.png`);
};

const setTheme = async (label) => {
  await page.locator('.theme-switch__btn', { hasText: label }).click();
  await page.waitForTimeout(3200);
};

console.log(`\nScreenshots from ${BASE}\n`);
await page.goto(BASE, { waitUntil: 'domcontentloaded' });
await page.locator('.auth-card').waitFor({ timeout: 15000 });
await page.waitForTimeout(900);
await shot('01-auth');

await page.getByRole('button', { name: 'Войти в демо-аккаунт' }).click();
await page.locator('.map-view').waitFor({ timeout: 15000 });
await page.waitForTimeout(5000);
await shot('02-map-classic');

await setTheme('Найт-Сити');
await shot('03-map-cyberpunk');

await setTheme('Вайс-Сити');
await shot('04-map-gta6');

await page.locator('.view-switch button', { hasText: 'Список' }).click();
await page.waitForTimeout(3500);
await shot('05-list');

await page.locator('.view-switch button', { hasText: 'Карта' }).click();
await page.waitForTimeout(1000);
await page.locator('.place-card--compact').first().click();
await page.waitForTimeout(4200);
await shot('06-place-popup');

await setTheme('Схема');
await page.locator('.map-switcher__btn').click();
await page.locator('.maps-pop__item', { hasText: 'Москва на выходные' }).click();
await page.locator('.map-head__title-row h2', { hasText: 'Москва на выходные' }).waitFor();
await page.waitForTimeout(4200);
await shot('07-shared-map');

await page.locator('.map-head__actions .icon-btn--accent').click();
await page.locator('.share-code').waitFor();
await page.waitForTimeout(600);
await shot('08-share');
await page.keyboard.press('Escape');
await page.waitForTimeout(400);

await page.locator('.map-fab').click();
await page.locator('.place-editor').waitFor();
await page.waitForTimeout(1400);
await shot('09-editor');
await page.keyboard.press('Escape');
await page.waitForTimeout(300);

await page.locator('.map-switcher__btn').click();
await page.waitForTimeout(300);
await shot('10-maps-menu');
await page.keyboard.press('Escape');

await page.locator('.map-switcher__btn').click();
await page.locator('.maps-pop__item', { hasText: 'Моя Москва' }).click();
await page.waitForTimeout(2500);
await page.locator('.map-head__actions .icon-btn:not(.icon-btn--accent)').click();
await page.locator('.map-editor').waitFor();
await page.waitForTimeout(400);
await shot('11-map-settings');
await page.keyboard.press('Escape');

await page.setViewportSize({ width: 390, height: 844 });
await page.locator('.view-switch button', { hasText: 'Карта' }).click();
await page.goto(BASE, { waitUntil: 'domcontentloaded' });
await page.locator('.map-head').waitFor({ timeout: 15000 });
await page.waitForTimeout(4500);
await shot('12-mobile-map');

await page.locator('.view-switch button', { hasText: 'Список' }).click();
await page.waitForTimeout(2800);
await shot('13-mobile-list');

console.log(errors.length ? `\nBrowser errors:\n${errors.join('\n')}\n` : '\nNo browser console errors.\n');
await browser.close();
