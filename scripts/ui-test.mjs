/**
 * Browser-level user journey test.
 * Usage: node scripts/ui-test.mjs [baseUrl]
 */
import { chromium } from 'playwright-core';

const BASE = (process.argv[2] || 'http://127.0.0.1:3001').replace(/\/$/, '');
const stamp = Date.now();
const placeName = `Тест UI ${stamp % 10000}`;
const mapName = `UI карта ${stamp % 10000}`;

let checks = 0;
let failures = 0;

async function check(label, fn) {
  checks += 1;
  try {
    await fn();
    console.log(`  ✓ ${label}`);
  } catch (error) {
    failures += 1;
    console.error(`  ✗ ${label} — ${error.message.split('\n')[0]}`);
  }
}

const browser = await chromium.launch({ channel: 'msedge', headless: true });
const context = await browser.newContext({
  viewport: { width: 1440, height: 940 },
  locale: 'ru-RU',
  timezoneId: 'Europe/Moscow',
});
const page = await context.newPage();
const errors = [];
page.on('pageerror', (error) => errors.push(error.message));
page.on('console', (message) => {
  if (message.type() === 'error') errors.push(message.text());
});

console.log(`\nUI journey test → ${BASE}\n`);

await page.goto(BASE, { waitUntil: 'domcontentloaded' });
await page.locator('.auth-card').waitFor({ timeout: 15000 });
await check('auth screen renders', async () => {
  const heading = await page.locator('.auth-hero h1').innerText();
  if (!heading.includes('ТВОЯ МОСКВА')) throw new Error(`unexpected heading: ${heading}`);
});

await page.getByRole('button', { name: 'Войти в демо-аккаунт' }).click();
await page.locator('.map-head').waitFor({ timeout: 20000 });
await check('demo login opens map', async () => {
  const title = await page.locator('.map-head__title-row h2').innerText();
  if (!title.includes('Моя Москва')) throw new Error(`title: ${title}`);
});
await check('markers rendered', async () => {
  await page.waitForTimeout(800);
  const count = await page.locator('.mk').count();
  if (count < 15) throw new Error(`only ${count} markers`);
});

// --- add place -----------------------------------------------------
await page.locator('.sidebar .btn--add').click();
await page.locator('.place-editor').waitFor({ timeout: 10000 });
await page.locator('.place-editor input[placeholder="Например, Парк Горького"]').fill(placeName);
await page.locator('.cat-btn', { hasText: 'Еда' }).click();
await page.locator('.place-editor textarea').fill('Проверка пользовательского сценария: описание, точка и статус.');
await page.locator('.locator__map').click({ position: { x: 90, y: 90 } });
await page.waitForTimeout(300);
await check('location picker sets coordinates', async () => {
  const coords = await page.locator('.locator__coords').innerText();
  if (!coords.includes('° N')) throw new Error(`coords: ${coords}`);
});
await page.locator('.modal__foot .btn--primary').click();
await page.locator('.toast', { hasText: 'Место добавлено' }).waitFor({ timeout: 10000 });
await check('place created via UI', async () => {
  await page.locator('.place-card--compact', { hasText: placeName }).first().waitFor({ timeout: 10000 });
});

// --- edit place ----------------------------------------------------
const card = page.locator('.place-card--compact', { hasText: placeName }).first();
await card.scrollIntoViewIfNeeded();
await card.hover();
await card.locator('.place-card__edit').click();
await page.locator('.modal', { hasText: 'Редактировать место' }).waitFor({ timeout: 10000 });
await page.locator('.segmented button', { hasText: 'Посещено' }).click();
await page.locator('.stars-input button').nth(4).click();
await page.locator('.modal__foot .btn--primary').click();
await page.locator('.toast', { hasText: 'Место обновлено' }).waitFor({ timeout: 10000 });
await page.waitForTimeout(800);
await check('place edited to visited', async () => {
  const cls = await page.locator('.place-card--compact', { hasText: placeName }).first().getAttribute('class');
  if (!cls?.includes('is-visited')) throw new Error(`class: ${cls}`);
});

// --- edit modal deletion -------------------------------------------
const visitedCard = page.locator('.place-card--compact', { hasText: placeName }).first();
await visitedCard.scrollIntoViewIfNeeded();
await visitedCard.hover();
await visitedCard.locator('.place-card__edit').click();
await page.locator('.modal', { hasText: 'Редактировать место' }).waitFor({ timeout: 10000 });
await page.locator('.modal-actions__left .btn--danger-ghost').click();
await page.locator('.modal-actions__left .btn--danger').click();
await page.locator('.toast', { hasText: 'Место удалено' }).waitFor({ timeout: 10000 });
await check('place deleted', async () => {
  await page.waitForTimeout(700);
  const count = await page.locator('.place-card--compact', { hasText: placeName }).count();
  if (count !== 0) throw new Error('place still visible');
});

// --- create map ----------------------------------------------------
await page.locator('.map-switcher__btn').click();
await page.locator('.maps-pop__foot .btn--primary').click();
await page.locator('.map-editor').waitFor({ timeout: 10000 });
await page.locator('.map-editor input[placeholder="Например, Москва на выходные"]').fill(mapName);
await page.locator('.map-editor textarea').fill('Карта, созданная в UI-тесте.');
await page.locator('.emoji-btn', { hasText: '🚀' }).click();
await page.locator('.modal__foot .btn--primary').click();
await page.locator('.toast', { hasText: 'Карта создана' }).waitFor({ timeout: 10000 });
await check('map created and selected', async () => {
  await page.locator('.map-head__title-row h2', { hasText: mapName }).waitFor({ timeout: 10000 });
});

// --- share code ----------------------------------------------------
await page.locator('.map-head__actions .icon-btn--accent').click();
await page.locator('.share-code').waitFor({ timeout: 10000 });
const code = (await page.locator('.share-code__value').innerText()).trim();
await check('share code visible', async () => {
  if (code.length < 6) throw new Error(`code: ${code}`);
});
await page.keyboard.press('Escape');
await page.waitForTimeout(400);

// --- logout --------------------------------------------------------
await page.locator('.user-menu__btn').click();
await page.locator('.user-pop__logout').click();
await page.locator('.auth-card').waitFor({ timeout: 10000 });
await check('logout returns to auth', async () => {});

// --- register second user -----------------------------------------
await page.locator('.auth-tabs button', { hasText: 'Регистрация' }).click();
const email = `ui.${stamp}@moscow.app`;
await page.locator('.auth-form input[placeholder="Например, Демид"]').fill('Тестовый Игрок');
await page.locator('.auth-form input[placeholder="you@moscow.app"]').fill(email);
await page.locator('.auth-form input[placeholder="Минимум 8 символов"]').fill('uitestpass1');
await page.locator('.auth-form input[placeholder="Ещё раз"]').fill('uitestpass1');
await page.locator('.auth-form button[type="submit"]').click();
await page.locator('.map-head').waitFor({ timeout: 20000 });
await check('registration opens starter map', async () => {
  const title = await page.locator('.map-head__title-row h2').innerText();
  if (!title.includes('Моя Москва')) throw new Error(`title: ${title}`);
});

// --- join through invite link -------------------------------------
await page.goto(`${BASE}/?join=${code}`, { waitUntil: 'domcontentloaded' });
await page.locator('.join').waitFor({ timeout: 20000 });
const prefilled = await page.locator('.code-input').inputValue();
await check('invite link prefills join modal', async () => {
  if (prefilled !== code) throw new Error(`prefilled "${prefilled}" !== "${code}"`);
});
await page.locator('.join .btn--primary').click();
await page.locator('.toast', { hasText: 'присоединились' }).waitFor({ timeout: 12000 });
await check('joined shared map as editor', async () => {
  await page.locator('.map-head__title-row h2', { hasText: mapName }).waitFor({ timeout: 12000 });
  const shareButton = await page.locator('.map-head__actions .icon-btn--accent').count();
  if (shareButton !== 1) throw new Error('editor should see share button');
});

// --- list view -----------------------------------------------------
await page.locator('.view-switch button', { hasText: 'Список' }).click();
await page.waitForTimeout(800);
await check('list view opens', async () => {
  const heading = await page.locator('.list-view__head h1').innerText();
  if (!heading.includes('ВСЕ МЕСТА')) throw new Error(`heading: ${heading}`);
});
await check('empty shared map shows empty state', async () => {
  const text = await page.locator('.list-view__empty').innerText();
  if (!text.includes('Здесь пока тихо')) throw new Error(`text: ${text}`);
});

console.log(errors.length ? `\nBrowser errors:\n${errors.join('\n')}\n` : '\nNo browser console errors.\n');
console.log(`${failures === 0 ? 'PASS' : 'FAIL'}: ${checks - failures}/${checks} checks\n`);

await browser.close();
process.exit(failures === 0 ? 0 : 1);
