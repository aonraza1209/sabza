// Installing Sabza, and opening it without a connection.
import { expect, test, type Page } from '@playwright/test';
import { FakeSupabase } from './support/fakeSupabase';
import { accessible, button, fits, home, onPhone, openSettings } from './support/page';

const EMAIL = 'aon@example.com';
const PASSWORD = 'pothos-ivy-lily';
const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Mobile/15E148 Safari/604.1'; // prettier-ignore
let fake: FakeSupabase;

async function logIn(page: Page) {
  await page.goto('/log-in');
  await page.getByRole('textbox', { name: 'Email' }).fill(EMAIL);
  await page.getByLabel('Password', { exact: true }).fill(PASSWORD);
  await button(page, 'Log in').click();
  await expect(home(page, 'Our home')).toBeVisible();
}

/** What Chrome does when a site can be installed. */
const offer = (page: Page) =>
  page.evaluate(() => {
    const event = Object.assign(new Event('beforeinstallprompt', { cancelable: true }), {
      prompt: async () => {
        document.title = 'asked';
        return { outcome: 'accepted' };
      },
    });
    window.dispatchEvent(event);
  });

test.beforeEach(async ({ page }) => {
  fake = await new FakeSupabase(page).start();
  fake.users.set(EMAIL, { password: PASSWORD, confirmed: true });
  fake.households.set(EMAIL, { id: 'home-1', name: 'Our home' });
  const at = '2026-12-01T00:00:00Z';
  fake.tables.plants = new Map([
    ['ivy', { id: 'ivy', org_id: 'home-1', name: 'Curly ivy', dry_to: 'top', sort_order: 0, deleted_at: null, created_at: at, updated_at: at }], // prettier-ignore
  ]);
});

test('the manifest has what phones need, and its icons exist', async ({ page, request }) => {
  await page.goto('/');
  const href = await page.locator('link[rel=manifest]').getAttribute('href');
  const manifest = await (await request.get(href!)).json();
  expect(manifest).toMatchObject({ name: 'Sabza', start_url: '/', display: 'standalone' });
  const touch = await page.locator('link[rel=apple-touch-icon]').getAttribute('href');
  const icons = [...manifest.icons, { src: touch, sizes: '180x180' }];
  for (const { src, sizes } of icons) {
    const size = await page.evaluate(async (address) => {
      const image = new Image();
      image.src = address;
      await image.decode();
      return `${image.naturalWidth}x${image.naturalHeight}`;
    }, src);
    expect(size).toBe(sizes);
  }
});

test('the browser’s own question is one tap away', async ({ page }) => {
  await logIn(page);
  await openSettings(page);
  const label = onPhone(page) ? 'Install Sabza' : 'Install on this computer';
  await offer(page);
  await accessible(page);
  await fits(page);
  await button(page, label).click();
  await expect(page.getByText('Sabza is being installed.')).toBeVisible();
  expect(await page.title()).toBe('asked');
  await page.evaluate(() => window.dispatchEvent(new Event('appinstalled')));
  await expect(button(page, label)).toBeHidden();
});

test.describe('on an iPhone', () => {
  test.use({ userAgent: IPHONE });
  test('the steps are in Settings and at the end of Today', async ({ page }) => {
    await logIn(page);
    await button(page, 'Install Sabza on this phone').click();
    const steps = page.getByRole('dialog', { name: 'Install Sabza' });
    await expect(steps.getByRole('listitem')).toHaveCount(4);
    await expect(steps).toContainText('Add to Home Screen');
    await accessible(page);
    await fits(page);
    await button(page, 'OK').click();
    await openSettings(page);
    await button(page, 'Install Sabza').click();
    await expect(steps).toBeVisible();
  });
});

test.describe('without a connection', () => {
  test.use({ serviceWorkers: 'allow' });
  test('Sabza opens, with the plants, on any page', async ({ page, context }) => {
    await logIn(page);
    await page.getByRole('navigation').getByRole('link', { name: 'Plants' }).click();
    await expect(page.getByText('Curly ivy').first()).toBeVisible();
    await page.evaluate(() => navigator.serviceWorker.ready.then(() => undefined));
    fake.offline = true;
    await context.setOffline(true);
    await page.goto('/');
    await expect(home(page, 'Our home')).toBeVisible();
    await expect(page.getByText('You’re offline.')).toBeVisible();
    // Neither page was opened before, so its code comes from the kept files.
    await page.goto('/plants/ivy');
    await expect(page.getByRole('heading', { level: 1, name: 'Curly ivy' })).toBeVisible();
    await page.goto('/schedule');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  });

  test('nothing private is kept with the app’s files', async ({ page }) => {
    await logIn(page);
    await page.evaluate(() => navigator.serviceWorker.ready.then(() => undefined));
    await page.goto('/join?i=not-a-token');
    const kept = await page.evaluate(async () => {
      const names = await caches.keys();
      const requests = await Promise.all(names.map(async (n) => (await caches.open(n)).keys()));
      return requests.flat().map((r) => r.url);
    });
    const { origin } = new URL(page.url());
    expect(kept.length).toBeGreaterThan(20);
    for (const url of kept)
      expect(url.slice(origin.length)).toMatch(/^\/($|_expo\/|assets\/|icons\/|[\w-]+\.(svg|ico|webmanifest)$)/); // prettier-ignore
  });
});
