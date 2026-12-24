import { expect, test, type Page } from '@playwright/test';
import { FakeSupabase } from './support/fakeSupabase';
import { accessible, button, check, fits, onPhone, title, toCheck } from './support/page';

const EMAIL = 'aon@example.com';
const PASSWORD = 'pothos-ivy-lily';
let fake: FakeSupabase;

/** Plants as the server holds them, each with a soil check every 7 days in winter. */
function plant(id: string, name: string, change: object = {}) {
  row('plants', { id, name, dry_to: 'top', sort_order: fake.tables.plants?.size ?? 0, ...change });
  plan(id, 'water', { winter_days: 7, summer_days: 5, start_on: '2026-12-23' });
}
const plan = (plantId: string, task: string, fields: object) =>
  row('care_plans', { id: `${plantId}-${task}`, plant_id: plantId, task_type: task, summer_days: 30, winter_days: 30, active_months: [], ...fields }); // prettier-ignore
const event = (plantId: string, done_on: string, change: object = {}) =>
  row('care_events', { id: `${plantId}-${done_on}`, plant_id: plantId, care_plan_id: `${plantId}-water`, plant_job_id: null, task_type: 'water', outcome: 'done', done_on, logged_at: `${done_on}T08:00:00Z`, ...change }); // prettier-ignore
function row(table: string, fields: { id: string; [column: string]: unknown }) {
  const at = '2026-12-01T00:00:00Z';
  (fake.tables[table] ??= new Map()).set(fields.id, { org_id: 'home-1', deleted_at: null, created_at: at, updated_at: at, ...fields }); // prettier-ignore
}
const log = () => [...(fake.tables.care_events?.values() ?? [])].filter((e) => !e.deleted_at);
const main = (page: Page) => page.getByRole('main');
const task = (page: Page, text: string | RegExp) =>
  page.getByRole('listitem').filter({ hasText: text });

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

test.describe('the task list on wider screens', () => {
  test.use({ viewport: { width: 1280, height: 800 } });
  test('mark care done in one tap, see the next date, and undo', async ({ page }) => {
    plant('ivy', 'Curly ivy');
    plant('lily', 'Peace lily', { condition: 'fair', notes: 'Brown tips.' });
    event('lily', '2026-12-14');
    plan('ivy', 'clean', { start_on: '2026-12-23' });
    row('plant_jobs', { id: 'job', plant_id: 'ivy', label: 'Check for mites' });
    await logIn(page);

    await expect(toCheck(page, 2)).toBeVisible();
    await expect(page.getByText('Wed 23 Dec, plus 2 other jobs, 1 late')).toBeVisible();
    await expect(page.getByRole('link', { name: /^Today ?4$/ })).toBeVisible();
    await expect(task(page, 'Peace lily')).toContainText('Last watered 9 days ago');
    await expect(task(page, 'Peace lily')).toContainText('2 days late');
    await expect(page.getByText('Fair condition. Brown tips.')).toBeVisible();
    await accessible(page);
    await fits(page);

    await button(page, 'Watering').click();
    await expect(page.getByRole('listitem')).toHaveCount(2);
    await button(page, 'Everything').click();

    await button(page, 'Watered, Peace lily').click();
    await expect(page.getByText('Peace lily watered. Next check 30 Dec')).toBeVisible();
    await expect(toCheck(page, 1)).toBeVisible();
    await expect.poll(() => log().length).toBe(2);
    await button(page, 'Undo').click();
    await expect(toCheck(page, 2)).toBeVisible();
    await expect.poll(() => log().length).toBe(1);

    await button(page, 'Watered, Peace lily').click();
    await button(page, 'Still wet, Curly ivy').click();
    await expect(page.getByText('Curly ivy: check again in 2 days')).toBeVisible();
    await expect(title(page, '2 jobs to do today')).toBeVisible();
    await button(page, 'Done, Check for mites, Curly ivy').click();
    await button(page, 'Skip, Clean leaves, Curly ivy').click();
    await expect(title(page, 'All your plants are looked after today')).toBeVisible();
    await expect(page.getByText('Next is Curly ivy: soil check in 2 days.')).toBeVisible();
    await expect
      .poll(() =>
        log()
          .map((e) => `${e.task_type} ${e.outcome}`)
          .sort(),
      )
      .toEqual(['clean skipped', 'job done', 'water done', 'water done', 'water still_wet']);
    await accessible(page);
  });
});

test('the list moves on when the day changes', async ({ page }) => {
  plant('ivy', 'Curly ivy');
  event('ivy', '2026-12-17');
  fake.loginSeconds = 48 * 3600;
  await logIn(page);
  await expect(title(page, 'All your plants are looked after today')).toBeVisible();
  await page.clock.setFixedTime('2026-12-24T08:00:00Z');
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  await expect(toCheck(page, 1)).toBeVisible();
});

test('log care for an earlier day', async ({ page }) => {
  plant('ivy', 'Curly ivy');
  plant('lily', 'Peace lily');
  await logIn(page);
  await button(page, 'Log care').click();
  await page.getByLabel('Plant', { exact: true }).selectOption('Peace lily');
  await page.getByLabel('Date').fill('2026-12-24');
  await page.getByLabel('Water in ml (optional)').fill('lots');
  await button(page, 'Save').click();
  await expect(page.getByText('Choose today’s date or an earlier one.')).toBeVisible();
  await expect(page.getByText('Enter a whole number from 1 to 20000.')).toBeVisible();
  await accessible(page);

  await page.getByLabel('Date').fill('2026-12-22');
  await page.getByLabel('Water in ml (optional)').fill('250');
  await page.getByLabel('Note (optional)').fill('From below');
  await button(page, 'Save').click();
  await expect(page.getByText('Peace lily watered. Next check 29 Dec')).toBeVisible();
  await expect
    .poll(() => log()[0])
    .toMatchObject({ plant_id: 'lily', care_plan_id: 'lily-water', done_on: '2026-12-22', amount_ml: 250, notes: 'From below' }); // prettier-ignore

  await button(page, 'Log care').click();
  await page.getByLabel('What you did').selectOption('Prune');
  await expect(button(page, 'Still wet')).toBeHidden();
  await expect(page.getByLabel('Water in ml (optional)')).toBeHidden();
  await button(page, 'Save').click();
  await expect(page.getByText('Curly ivy: prune done')).toBeVisible();
});

test('offers a longer interval after three wet checks, and leaves the choice', async ({ page }) => {
  plant('ivy', 'Curly ivy');
  for (const day of ['2026-12-17', '2026-12-19', '2026-12-21'])
    event('ivy', day, { outcome: 'still_wet' });
  await logIn(page);
  await expect(page.getByText('Curly ivy has been too wet 3 times in a row.')).toBeVisible();
  const winter = () => fake.tables.care_plans!.get('ivy-water')!.winter_days;
  expect(winter()).toBe(7);
  await button(page, 'Use 10 days, Curly ivy').click();
  await expect(page.getByText('Curly ivy: soil check every 10 days')).toBeVisible();
  await expect.poll(winter).toBe(10);
  await button(page, 'Undo').click();
  await expect.poll(winter).toBe(7);
});

test('log care from the plant’s page', async ({ page }) => {
  plant('ivy', 'Curly ivy');
  row('plant_jobs', { id: 'job', plant_id: 'ivy', label: 'Check for mites' });
  await logIn(page);
  await page.getByRole('navigation').getByRole('link', { name: 'Plants' }).click();
  await main(page)
    .getByRole('link', { name: /Curly ivy/ })
    .click();
  await expect(title(page, 'Curly ivy')).toBeVisible();
  await button(page, 'Watered').click();
  await expect(page.getByRole('heading', { name: 'Check soil 30 Dec' })).toBeVisible();
  await button(page, 'Done, Check for mites').click();
  await expect(button(page, 'Done, Check for mites')).toBeHidden();
  await expect(page.getByText('To do first')).toBeHidden();
  await button(page, onPhone(page) ? 'Log care' : 'Log other care').click();
  await expect(page.getByLabel('Plant', { exact: true })).toHaveValue('ivy');
  await accessible(page);
});

test('care logged offline is kept and sent later', async ({ page, context }) => {
  plant('ivy', 'Curly ivy');
  await logIn(page);
  await expect(toCheck(page, 1)).toBeVisible();
  fake.offline = true;
  await context.setOffline(true);
  await expect(page.getByText('You’re offline.')).toBeVisible();
  await check(page, 'Curly ivy');
  await expect(title(page, 'All your plants are looked after today')).toBeVisible();
  expect(log()).toHaveLength(0);
  fake.offline = false;
  await context.setOffline(false);
  await expect(page.getByText('You’re offline.')).toBeHidden();
  await expect.poll(() => log().length, { timeout: 40_000 }).toBe(1);
});

test('a new device never says there are no plants before it has looked', async ({ page }) => {
  plant('ivy', 'Curly ivy');
  let block = true;
  await page.route('**/rest/v1/plants*', (route) => (block ? route.abort() : route.fallback()));
  await logIn(page);
  await expect(title(page, 'Loading your plants…')).toBeVisible();
  await expect(title(page, 'Your plants couldn’t load')).toBeVisible({ timeout: 15_000 });
  await accessible(page);
  block = false;
  await button(page, 'Try again').click();
  await expect(toCheck(page, 1)).toBeVisible();
});

test('bring over the tracker’s log, once', async ({ page }) => {
  plant('ivy', 'Curly ivy');
  plant('lily', 'Peace lily');
  await logIn(page);
  await page.getByRole('navigation').getByRole('link', { name: 'Plants' }).click();
  const paste = async (text: string) => {
    await button(page, 'Import tracker log').click();
    await page.getByLabel('Copied log').fill(text);
    await button(page, 'Check the log').click();
  };
  const copied = 'date,plant,task,result,ml,note\n2026-12-23,Curly ivy,Water,done,,\n2026-12-22,Peace lily,Water,wet,,\n2026-12-22,Fern,Water,done,,'; // prettier-ignore
  await paste('hello');
  await expect(page.getByText('That isn’t the tracker’s log.')).toBeVisible();
  await page.getByLabel('Copied log').fill(copied);
  await button(page, 'Check the log').click();
  await expect(page.getByRole('dialog', { name: 'Add 2 entries?' })).toBeVisible();
  await expect(page.getByText(/no plant here has the same name: Fern/)).toBeVisible();
  await accessible(page);
  await button(page, 'Add 2 entries').click();
  await expect(page.getByText('2 entries added to the log')).toBeVisible();
  await expect(page.getByRole('link', { name: /Curly ivy.*Check soil 30 Dec/ })).toBeVisible();
  await expect(page.getByRole('link', { name: /Peace lily.*Check soil tomorrow/ })).toBeVisible();
  await expect.poll(() => log().length).toBe(2);

  await paste(copied);
  await expect(page.getByRole('dialog', { name: 'Nothing new to add' })).toBeVisible();
  await expect(page.getByText('2 entries already here, so left out.')).toBeVisible();
  await button(page, 'Close').click();
  await button(page, 'Undo').click();
  await expect.poll(() => log().length).toBe(0);
});

test.describe('the closing row on wider screens', () => {
  test.use({ viewport: { width: 1280, height: 800 } });
  test('the row closes after the drop fills, and Undo brings it back meanwhile', async ({
    page,
  }) => {
    plant('ivy', 'Curly ivy');
    plant('lily', 'Peace lily');
    await logIn(page);
    await expect(toCheck(page, 2)).toBeVisible();
    const watered = button(page, 'Watered, Curly ivy');
    await watered.click();
    // Still there, but it can't be logged twice.
    await expect(watered).toBeDisabled();
    await button(page, 'Undo').click();
    await expect(watered).toBeEnabled();
    await expect.poll(() => log().length).toBe(0);

    await watered.click();
    await expect(watered).toBeHidden();
    await expect(button(page, 'Watered, Peace lily')).toBeEnabled();
    await expect.poll(() => log().length).toBe(1);
  });
});

test('nothing moves with reduced motion on', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  plant('ivy', 'Curly ivy');
  await logIn(page);
  await button(page, 'Log care').click();
  await expect(page.getByRole('dialog', { name: 'Log care' })).toBeVisible();
  const moving = () =>
    page.evaluate(() => document.getAnimations().filter((a) => a.effect?.getTiming().iterations !== Infinity).length); // prettier-ignore
  expect(await moving()).toBe(0);
  await button(page, 'Close this window').click();
  await check(page, 'Curly ivy');
  expect(await moving()).toBe(0);
  await expect(title(page, 'All your plants are looked after today')).toBeVisible();
});

for (const colorScheme of ['light', 'dark'] as const)
  test(`the bars, logo and footer in ${colorScheme}`, async ({ page }) => {
    await page.emulateMedia({ colorScheme });
    plant('ivy', 'Curly ivy');
    await logIn(page);
    await expect(page.getByRole('banner')).toContainText('Sabza');
    await expect(page.getByRole('navigation').getByRole('link', { name: /Today/ })).toHaveAttribute('aria-current', 'page'); // prettier-ignore
    const footer = page.getByRole('contentinfo');
    await expect(footer).toContainText('© 2026 aonbuilds');
    const wordmark = footer.getByRole('img', { name: 'aonbuilds' });
    await wordmark.scrollIntoViewIfNeeded();
    await expect(wordmark).toBeInViewport();
    const file = colorScheme === 'dark' ? '/aonbuilds-wordmark-reversed.svg' : '/aonbuilds-wordmark.svg'; // prettier-ignore
    await expect(footer.locator('img')).toHaveAttribute('src', file);
    expect((await page.request.get(file)).headers()['content-type']).toContain('image/svg+xml');
    // At the very end, the footer is clear of the floating bar.
    await page.getByRole('main').evaluate((el) => {
      const scroller = el.parentElement!.parentElement!.parentElement!;
      scroller.scrollTop = scroller.scrollHeight;
    });
    const places = (await page.getByRole('navigation').boundingBox())!;
    const end = (await footer.boundingBox())!;
    if (places.y > 200) expect(end.y + end.height).toBeLessThanOrEqual(places.y);
    await accessible(page);
    await button(page, 'Log care').click();
    await accessible(page);
    await button(page, 'Cancel').click();
    await page.getByRole('navigation').getByRole('link', { name: 'Plants' }).click();
    await expect(title(page, 'Plants')).toBeVisible();
    await accessible(page);
    await page.getByRole('main').getByRole('link', { name: /Curly ivy/ }).click(); // prettier-ignore
    await expect(title(page, 'Curly ivy')).toBeVisible();
    await accessible(page);
  });
