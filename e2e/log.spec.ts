import { expect, test, type Page } from '@playwright/test';
import { FakeSupabase } from './support/fakeSupabase';
import { accessible, button, fits, onPhone, part, title } from './support/page';

const EMAIL = 'aon@example.com';
const PASSWORD = 'pothos-ivy-lily';
const AT = '2026-12-01T00:00:00Z';
let fake: FakeSupabase;

function row(table: string, fields: { id: string; [column: string]: unknown }) {
  (fake.tables[table] ??= new Map()).set(fields.id, { org_id: 'home-1', deleted_at: null, created_at: AT, updated_at: AT, ...fields }); // prettier-ignore
}
function plant(id: string, name: string, change: object = {}) {
  row('plants', { id, name, dry_to: 'top', sort_order: fake.tables.plants?.size ?? 0, ...change });
  for (const task of ['water', 'clean'])
    row('care_plans', { id: `${id}-${task}`, plant_id: id, task_type: task, summer_days: 7, winter_days: 7, start_on: '2026-12-23', active_months: [] }); // prettier-ignore
}
const event = (id: string, plantId: string, done_on: string, change: object = {}) =>
  row('care_events', { id, plant_id: plantId, care_plan_id: `${plantId}-water`, plant_job_id: null, task_type: 'water', outcome: 'done', done_on, amount_ml: null, notes: '', logged_at: `${done_on}T08:00:00Z`, ...change }); // prettier-ignore
const saved = (id: string) => fake.tables.care_events!.get(id)!;
const go = (page: Page, name: string) =>
  page.getByRole('navigation').getByRole('link', { name }).click();
const day = (page: Page, name: string) => page.getByRole('group', { name, exact: true });

async function logIn(page: Page) {
  await page.clock.setFixedTime('2026-12-23T08:00:00Z');
  await page.goto('/log-in');
  await page.getByRole('textbox', { name: 'Email' }).fill(EMAIL);
  await page.getByLabel('Password', { exact: true }).fill(PASSWORD);
  await button(page, 'Log in').click();
  await expect(page.getByRole('navigation')).toBeVisible();
}
async function openPlant(page: Page, name: string) {
  await go(page, 'Plants');
  await expect(title(page, 'Plants')).toBeVisible(); // the log links to the plant too
  await page.getByRole('main').getByRole('link', { name }).click();
  await expect(title(page, name)).toBeVisible();
}

test.beforeEach(async ({ page }) => {
  fake = await new FakeSupabase(page).start();
  fake.users.set(EMAIL, { password: PASSWORD, confirmed: true });
  fake.households.set(EMAIL, { id: 'home-1', name: 'Our home' });
});

for (const colorScheme of ['light', 'dark'] as const)
  test(`the log by day, for every plant or one, in ${colorScheme}`, async ({ page }) => {
    await page.emulateMedia({ colorScheme });
    plant('ivy', 'Curly ivy');
    plant('fern', 'Old fern', { archived_at: AT });
    event('a', 'ivy', '2026-12-23', { amount_ml: 250, notes: 'From below' });
    event('b', 'ivy', '2026-12-22', { outcome: 'still_wet' });
    event('c', 'fern', '2026-12-22', { task_type: 'clean', care_plan_id: 'fern-clean' });
    event('d', 'ivy', '2025-12-31', { outcome: 'skipped' });
    await logIn(page);
    await go(page, 'Log');
    await expect(title(page, 'Care log')).toBeVisible();
    await expect(day(page, 'Today, Wed 23 Dec')).toContainText('Watered, 250 ml');
    await expect(day(page, 'Today, Wed 23 Dec')).toContainText('From below');
    await expect(day(page, 'Yesterday, Tue 22 Dec').getByRole('listitem')).toHaveCount(2);
    await expect(day(page, 'Wed 31 Dec 2025')).toContainText('Skipped: water');
    await accessible(page);
    await fits(page);

    await page.getByLabel('Show', { exact: true }).selectOption('Old fern (archived)');
    await expect(page.getByRole('main').getByRole('listitem')).toHaveCount(1);
    await expect(page.getByRole('main').getByRole('listitem')).toContainText('Leaves cleaned');
  });

test('an empty log says so, and a long one opens bit by bit', async ({ page }) => {
  plant('ivy', 'Curly ivy');
  await logIn(page);
  await go(page, 'Log');
  await expect(page.getByText('No care logged yet.')).toBeVisible();
  await accessible(page);
  for (let i = 1; i <= 20; i++) event(`e${i}`, 'ivy', `2026-11-${String(i).padStart(2, '0')}`);
  await page.reload();
  await expect(page.getByRole('main').getByRole('listitem')).toHaveCount(20);
  await openPlant(page, 'Curly ivy');
  await part(page, 'Log');
  const entries = page.getByRole('button', { name: /^Edit, / });
  await expect(entries).toHaveCount(8);
  await fits(page);
  await button(page, 'Show older').click();
  await button(page, 'Show older').click();
  await expect(entries).toHaveCount(20);
  await expect(button(page, 'Show older')).toBeHidden();
});

test('fix the date of an entry on the plant’s page, and its next check moves', async ({ page }) => {
  plant('ivy', 'Curly ivy');
  event('a', 'ivy', '2026-12-23', { amount_ml: 250 });
  await logIn(page);
  await openPlant(page, 'Curly ivy');
  await expect(page.getByRole('heading', { name: 'Check soil 30 Dec' })).toBeVisible();
  await part(page, 'Log');
  await button(page, 'Edit, Watered, 2026-12-23').click();
  await expect(page.getByRole('dialog', { name: 'Edit entry' })).toBeVisible();
  await expect(page.getByLabel('Water in ml (optional)')).toHaveValue('250');
  await page.getByLabel('Date').fill('2026-12-24');
  await button(page, 'Save').click();
  await expect(page.getByText('Choose today’s date or an earlier one.')).toBeVisible();
  await accessible(page);
  await fits(page);
  await page.getByLabel('Date').fill('2026-12-20');
  await button(page, 'Save').click();
  await expect(page.getByText('Entry updated. Next check 27 Dec')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Check soil 27 Dec' })).toBeVisible();
  await expect.poll(() => saved('a')).toMatchObject({ done_on: '2026-12-20', amount_ml: 250 });
  await button(page, 'Undo').click();
  await expect(page.getByRole('heading', { name: 'Check soil 30 Dec' })).toBeVisible();
  await expect.poll(() => saved('a').done_on).toBe('2026-12-23');
});

test('move an entry logged for the wrong plant or task, and undo it', async ({ page }) => {
  plant('ivy', 'Curly ivy');
  plant('lily', 'Peace lily');
  row('care_plans', { id: 'turn', plant_id: 'lily', task_type: 'custom', custom_label: 'Turn the pot', summer_days: 7, winter_days: 7, start_on: '2026-12-23', active_months: [] }); // prettier-ignore
  event('a', 'ivy', '2026-12-22', { amount_ml: 250 });
  await logIn(page);
  await go(page, 'Log');
  await button(page, 'Edit, Watered, Curly ivy, 2026-12-22').click();
  await page.getByLabel('Plant', { exact: true }).selectOption('Peace lily');
  await button(page, 'Save').click();
  await expect(page.getByText('Entry updated. Next check 29 Dec')).toBeVisible();
  await expect
    .poll(() => saved('a'))
    .toMatchObject({ plant_id: 'lily', care_plan_id: 'lily-water', amount_ml: 250 });

  await button(page, 'Edit, Watered, Peace lily, 2026-12-22').click();
  await page.getByLabel('What you did').selectOption('Turn the pot');
  await button(page, 'Save').click();
  const turned = button(page, 'Edit, Turn the pot, Peace lily, 2026-12-22');
  await expect(turned).toBeVisible();
  await expect
    .poll(() => saved('a'))
    .toMatchObject({ task_type: 'custom', care_plan_id: 'turn', amount_ml: null });
  await button(page, 'Undo').click();
  await expect(turned).toBeHidden();
  await expect
    .poll(() => saved('a'))
    .toMatchObject({ task_type: 'water', care_plan_id: 'lily-water', amount_ml: 250 });
});

test('an entry for a task that was removed keeps its name and its link', async ({ page }) => {
  plant('ivy', 'Curly ivy');
  row('care_plans', { id: 'turn', plant_id: 'ivy', task_type: 'custom', custom_label: 'Turn the pot', summer_days: 7, winter_days: 7, start_on: '2026-12-23', active_months: [], deleted_at: AT }); // prettier-ignore
  event('a', 'ivy', '2026-12-22', { task_type: 'custom', care_plan_id: 'turn' });
  await logIn(page);
  await go(page, 'Log');
  await button(page, 'Edit, Turn the pot, Curly ivy, 2026-12-22').click();
  await expect(page.getByLabel('What you did').locator('option:checked')).toHaveText('Turn the pot'); // prettier-ignore
  await page.getByLabel('Note (optional)').fill('A quarter turn');
  await button(page, 'Save').click();
  await expect.poll(() => saved('a').notes).toBe('A quarter turn');
  expect(saved('a').care_plan_id).toBe('turn');
});

test('delete an entry: a job comes back, and Undo restores it', async ({ page }) => {
  plant('ivy', 'Curly ivy');
  row('plant_jobs', { id: 'mites', plant_id: 'ivy', label: 'Check for mites' });
  event('j', 'ivy', '2026-12-21', { task_type: 'job', care_plan_id: null, plant_job_id: 'mites' });
  event('w', 'ivy', '2026-12-20');
  await logIn(page);
  await openPlant(page, 'Curly ivy');
  await part(page, 'Log');
  await button(page, 'Edit, Check for mites, 2026-12-21').click();
  await expect(page.getByLabel('What you did')).toBeHidden(); // a job stays with its plant
  await accessible(page);
  await button(page, 'Delete entry').click();
  await expect(page.getByText('Entry deleted. The job is back on the list.')).toBeVisible();
  await expect.poll(() => saved('j').deleted_at).toBeTruthy();
  await part(page, 'Jobs');
  await expect(button(page, 'Done, Check for mites')).toBeVisible();
  await button(page, 'Undo').click();
  await expect(button(page, 'Done, Check for mites')).toBeHidden();
  await expect.poll(() => saved('j').deleted_at).toBeNull();

  await part(page, 'Log');
  await button(page, 'Edit, Watered, 2026-12-20').click();
  await button(page, 'Delete entry').click();
  await expect(page.getByText('Entry deleted. Next check today')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Check soil today' })).toBeVisible();
});

test('a change the server refuses is undone', async ({ page }) => {
  plant('ivy', 'Curly ivy');
  event('a', 'ivy', '2026-12-23');
  await logIn(page);
  await go(page, 'Log');
  fake.refuses.add('care_events');
  await button(page, 'Edit, Watered, Curly ivy, 2026-12-23').click();
  await button(page, 'Delete entry').click();
  await expect(page.getByText('A change couldn’t be saved, so it was undone.')).toBeVisible();
  await expect(button(page, 'Edit, Watered, Curly ivy, 2026-12-23')).toBeVisible();
});

test('the plant’s page fits a very small phone', async ({ page }) => {
  test.skip(!onPhone(page), 'a phone layout');
  await page.setViewportSize({ width: 320, height: 640 });
  plant('ivy', 'Curly ivy');
  await logIn(page);
  await openPlant(page, 'Curly ivy');
  await part(page, 'Log');
  await fits(page);
  await accessible(page);
});
