// The phone screens: Today as a photo board, and everything short enough to fit one screen.
import { expect, test, type Page } from '@playwright/test';
import { FakeSupabase } from './support/fakeSupabase';
import { accessible, button, fits, part, tile, title } from './support/page';

const EMAIL = 'aon@example.com';
const PASSWORD = 'pothos-ivy-lily';
const AT = '2026-12-01T00:00:00Z';
let fake: FakeSupabase;

test.use({ viewport: { width: 390, height: 844 } });

function row(table: string, fields: { id: string; [column: string]: unknown }) {
  (fake.tables[table] ??= new Map()).set(fields.id, { org_id: 'home-1', deleted_at: null, created_at: AT, updated_at: AT, ...fields }); // prettier-ignore
}
function plant(id: string, name: string, change: object = {}) {
  row('plants', { id, name, dry_to: 'top', sort_order: fake.tables.plants?.size ?? 0, ...change });
  plan(id, 'water', { winter_days: 7, summer_days: 5 });
}
const plan = (plantId: string, task: string, change: object = {}) =>
  row('care_plans', { id: `${plantId}-${task}`, plant_id: plantId, task_type: task, summer_days: 30, winter_days: 30, active_months: [], start_on: '2026-12-23', ...change }); // prettier-ignore
const job = (id: string, plantId: string, label: string) =>
  row('plant_jobs', { id, plant_id: plantId, label });
const logged = () =>
  [...(fake.tables.care_events?.values() ?? [])]
    .filter((e) => !e.deleted_at)
    .map((e) => `${e.plant_id} ${e.task_type} ${e.outcome}`)
    .sort();
const go = (page: Page, name: RegExp) =>
  page.getByRole('navigation').getByRole('link', { name }).click();

async function logIn(page: Page) {
  await page.clock.setFixedTime('2026-12-23T08:00:00Z');
  await page.goto('/log-in');
  await page.getByRole('textbox', { name: 'Email' }).fill(EMAIL);
  await page.getByLabel('Password', { exact: true }).fill(PASSWORD);
  await button(page, 'Log in').click();
}

test.beforeEach(async ({ page }) => {
  fake = await new FakeSupabase(page).start();
  fake.users.set(EMAIL, { password: PASSWORD, confirmed: true });
  fake.households.set(EMAIL, { id: 'home-1', name: 'Our home' });
});

test('log several plants at once, with one Undo', async ({ page }) => {
  plant('ivy', 'Curly ivy');
  plant('lily', 'Peace lily', { dry_to: 'half' });
  plant('fern', 'Fern');
  await logIn(page);
  await expect(title(page, '3 plants to check')).toBeVisible();
  await expect(tile(page, 'Peace lily')).toContainText('Top half dry?');
  await tile(page, 'Curly ivy').click();
  await tile(page, 'Peace lily').click();
  await expect(tile(page, 'Peace lily')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('navigation')).toBeHidden(); // the bar now logs the selection
  await accessible(page);
  await fits(page);
  await button(page, 'Clear').click();
  await expect(tile(page, 'Peace lily')).toHaveAttribute('aria-pressed', 'false');
  await expect(page.getByRole('navigation')).toBeVisible();

  await button(page, 'Select all').click();
  await tile(page, 'Fern').click(); // tapping again leaves it out
  await button(page, 'Watered 2').click();
  await expect(page.getByText('2 plants watered')).toBeVisible();
  await expect(title(page, '1 plant to check')).toBeVisible();
  // They keep their places and say when to look next, but can't be logged twice.
  await expect(page.getByRole('listitem')).toHaveCount(3);
  await expect(tile(page, 'Curly ivy')).toContainText('Check soil 30 Dec');
  await expect(tile(page, 'Curly ivy')).toBeDisabled();
  await expect.poll(logged).toEqual(['ivy water done', 'lily water done']);
  await accessible(page);

  await button(page, 'Undo').click();
  await expect(title(page, '3 plants to check')).toBeVisible();
  await expect(tile(page, 'Curly ivy')).toBeEnabled();
  await expect.poll(logged).toEqual([]);

  await button(page, 'Select all').click();
  await button(page, 'Still wet, 3 plants').click();
  await expect(page.getByText('3 plants: check again in 2 days')).toBeVisible();
  await expect(title(page, 'All your plants are looked after today')).toBeVisible();
  await expect(tile(page, 'Fern')).toContainText('Still wet');
  await expect.poll(logged).toEqual(['fern', 'ivy', 'lily'].map((id) => `${id} water still_wet`));
});

test('a late plant says so', async ({ page }) => {
  plant('ivy', 'Curly ivy');
  row('care_events', { id: 'e', plant_id: 'ivy', care_plan_id: 'ivy-water', plant_job_id: null, task_type: 'water', outcome: 'done', done_on: '2026-12-14', logged_at: '2026-12-14T08:00:00Z' }); // prettier-ignore
  await logIn(page);
  await expect(tile(page, 'Curly ivy')).toContainText('2 days late');
});

test('other jobs open from the plant’s photo', async ({ page }) => {
  plant('ivy', 'Curly ivy');
  plan('ivy', 'clean');
  job('mites', 'ivy', 'Check for mites');
  await logIn(page);
  await button(page, 'Other jobs 2').click();
  await tile(page, 'Curly ivy').click();
  const sheet = page.getByRole('dialog', { name: 'Curly ivy' });
  await expect(sheet.getByRole('listitem')).toHaveCount(2);
  await accessible(page);
  await button(page, 'Done, Check for mites, Curly ivy').click();
  await expect.poll(logged).toEqual(['ivy job done']);
  await sheet.getByRole('button', { name: 'Undo, Check for mites, Curly ivy' }).click();
  await expect.poll(logged).toEqual([]);
  await button(page, 'Done, Check for mites, Curly ivy').click();
  await button(page, 'Skip, Clean leaves, Curly ivy').click();
  // The last one closes the window, and its Undo is still at hand.
  await expect(sheet).toBeHidden();
  await expect.poll(logged).toEqual(['ivy clean skipped', 'ivy job done']);
  await expect(button(page, 'Other jobs 1')).toBeHidden();
  await button(page, 'Undo').click();
  await expect(button(page, 'Other jobs 1')).toBeVisible();
});

test('a plant that needs attention is marked on its photo', async ({ page }) => {
  plant('ivy', 'Curly ivy', { condition: 'good' });
  plant('lily', 'Peace lily', { condition: 'poor' });
  await logIn(page);
  await go(page, /Plants/);
  await expect(page.getByRole('link', { name: /Peace lily/ })).toContainText('Poor');
  await expect(page.getByRole('link', { name: /Curly ivy/ })).not.toContainText('Good');
  await button(page, 'Add plant').click();
  await expect(page.getByRole('dialog', { name: 'Add plant' })).toBeVisible();
});

for (const colorScheme of ['light', 'dark'] as const)
  test(`eleven plants without a long scroll, in ${colorScheme}`, async ({ page }) => {
    await page.emulateMedia({ colorScheme });
    for (let i = 1; i <= 11; i++) {
      plant(`p${i}`, `Trailing pothos ${i}`, {
        species: 'Golden pothos',
        light: 'low',
        condition: 'fair',
        notes: 'New leaves.',
      });
      if (i > 8) plan(`p${i}`, 'water', { start_on: '2026-12-27' }); // 8 due today
      job(`j${i}`, `p${i}`, 'Check for mites');
    }
    await logIn(page);
    /** Everything to look at ends above the floating bar, with no scrolling. */
    const fitsOneScreen = async (last: ReturnType<Page['locator']>) => {
      const bar = (await page.getByRole('navigation').boundingBox())!;
      const box = (await last.boundingBox())!;
      expect(box.y + box.height).toBeLessThanOrEqual(bar.y);
      await fits(page);
      await accessible(page);
    };
    const lastTile = page.getByRole('main').getByRole('listitem').last();
    await expect(title(page, '8 plants to check')).toBeVisible();
    await fitsOneScreen(lastTile);
    await button(page, 'Other jobs 11').click();
    await expect(page.getByRole('main').getByRole('listitem')).toHaveCount(11);
    await fitsOneScreen(lastTile);
    await go(page, /Schedule/);
    await expect(title(page, 'Next 7 days')).toBeVisible();
    await fitsOneScreen(page.getByText('Soil check, estimate'));
    await go(page, /Plants/);
    await expect(title(page, 'Plants')).toBeVisible();
    await fitsOneScreen(button(page, 'Add plant'));
    await page.getByRole('link', { name: 'Trailing pothos 1 ' }).or(page.getByRole('link', { name: /pothos 1\D/ })).first().click(); // prettier-ignore
    await expect(button(page, 'Done, Check for mites')).toBeVisible();
    await fitsOneScreen(button(page, 'Done, Check for mites'));
    await part(page, 'Light');
    await fitsOneScreen(page.getByText('Patterned leaves may lose colour in low light.'));
    await part(page, 'Details');
    await fitsOneScreen(button(page, 'Add photo'));
  });

test('three places fit the bar on a very small phone', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  for (let i = 0; i < 12; i++) plant(`p${i}`, `Plant ${i}`);
  await logIn(page);
  await expect(title(page, '12 plants to check')).toBeVisible();
  await fits(page);
  const bar = (await page.getByRole('navigation').boundingBox())!;
  const last = (await page.getByRole('navigation').getByRole('link').last().boundingBox())!;
  expect(last.x + last.width).toBeLessThanOrEqual(bar.x + bar.width);
  await button(page, 'Select all').click();
  await fits(page);
  const clear = (await button(page, 'Clear').boundingBox())!;
  expect(clear.x + clear.width).toBeLessThanOrEqual(bar.x + bar.width);
});
