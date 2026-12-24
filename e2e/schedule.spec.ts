import { expect, test, type Page } from '@playwright/test';
import { FakeSupabase } from './support/fakeSupabase';
import { accessible, button, fits, onPhone, tile, title } from './support/page';

const EMAIL = 'aon@example.com';
const PASSWORD = 'pothos-ivy-lily';
const AT = '2026-12-01T00:00:00Z';
let fake: FakeSupabase;

function row(table: string, fields: { id: string; [column: string]: unknown }) {
  (fake.tables[table] ??= new Map()).set(fields.id, { org_id: 'home-1', deleted_at: null, created_at: AT, updated_at: AT, ...fields }); // prettier-ignore
}
/** A plant as it was before feeding plans: every 30 days, March to October, and no new columns. */
function plant(id: string, name: string, species: string) {
  row('plants', { id, name, species, dry_to: 'top', sort_order: fake.tables.plants?.size ?? 0 });
  const plan = (task: string, days: number, start_on: string, active_months: number[] = []) =>
    row('care_plans', { id: `${id}-${task}`, plant_id: id, task_type: task, summer_days: days, winter_days: days, start_on, active_months }); // prettier-ignore
  plan('water', 7, '2026-12-23');
  plan('fertilise', 30, '2027-03-01', [3, 4, 5, 6, 7, 8, 9, 10]);
  plan('clean', 30, '2027-01-15');
}
const planRow = (id: string) => fake.tables.care_plans!.get(id)!;
/** A task in the care schedule. On desktop the care log's list is on the same page. */
const schedule = (page: Page, name: string) =>
  page
    .getByRole('listitem')
    .filter({ hasText: name, has: page.getByRole('button', { name: /^Change, / }) });

async function open(page: Page, now = '2026-12-23T08:00:00Z') {
  await page.clock.setFixedTime(now);
  await page.goto('/log-in');
  await page.getByRole('textbox', { name: 'Email' }).fill(EMAIL);
  await page.getByLabel('Password', { exact: true }).fill(PASSWORD);
  await button(page, 'Log in').click();
  await page.getByRole('navigation').getByRole('link', { name: 'Plants' }).click();
  await expect(title(page, 'Plants')).toBeVisible();
}

test.beforeEach(async ({ page }) => {
  fake = await new FakeSupabase(page).start();
  fake.users.set(EMAIL, { password: PASSWORD, confirmed: true });
  fake.households.set(EMAIL, { id: 'home-1', name: 'Our home' });
});

test('set up feeding for every plant at once, and undo it', async ({ page }) => {
  plant('ivy', 'Curly ivy', 'English ivy');
  plant('lily', 'Lily', 'Peace lily');
  plant('fern', 'Fern', 'Boston fern');
  await open(page);
  const before = structuredClone(planRow('lily-fertilise'));
  await button(page, 'Set up feeding').click();
  const lily = page.getByRole('group', { name: 'Lily', exact: true });
  await expect(lily).toContainText('Now: Every 30 days, March to October.');
  await expect(lily).toContainText('Suggested: Quarter strength, every 49 days, March to August.');
  await expect(page.getByRole('group', { name: 'Fern' })).toContainText('No suggestion');
  await accessible(page);
  await fits(page);

  await page.getByLabel('Fertiliser', { exact: true }).selectOption('Add a fertiliser…');
  await lily.getByLabel('Pot width (cm)').fill('200');
  await button(page, 'Save').click();
  await expect(page.getByText('Name the fertiliser.')).toBeVisible();
  await expect(page.getByText('Enter a whole number of cm from 5 to 100.')).toBeVisible();
  await accessible(page);

  await page.getByLabel('Fertiliser name').fill('GreenGrow');
  await page.getByLabel('Label’s dose for 1 litre of water').fill('5');
  await lily.getByLabel('Pot width (cm)').fill('15');
  await page
    .getByRole('group', { name: 'Curly ivy' })
    .getByRole('button', { name: 'Keep as it is' })
    .click();
  await button(page, 'Save').click();
  await expect(page.getByText('Feeding set up for 1 plant')).toBeVisible();
  await expect
    .poll(() => planRow('lily-fertilise'))
    .toMatchObject({ winter_days: 49, summer_days: 49, feed_strength: 25, active_months: [3, 4, 5, 6, 7, 8], fertiliser_id: expect.any(String), start_on: '2027-03-01' }); // prettier-ignore
  expect(planRow('ivy-fertilise').feed_strength).toBeUndefined();

  await button(page, 'Undo').click();
  await expect
    .poll(() => planRow('lily-fertilise'))
    .toMatchObject({ winter_days: before.winter_days, active_months: before.active_months, feed_strength: null, fertiliser_id: null }); // prettier-ignore
  await expect.poll(() => fake.tables.plants!.get('lily')!.pot_width_cm).toBeNull();
});

test('Today and Log care say what to mix and how much to give', async ({ page }) => {
  plant('lily', 'Lily', 'Peace lily');
  row('fertilisers', { id: 'gg', name: 'GreenGrow', label_dose: 5, dose_unit: 'ml' });
  Object.assign(fake.tables.plants!.get('lily')!, { pot_width_cm: 15, has_drainage: true });
  Object.assign(planRow('lily-fertilise'), { summer_days: 49, winter_days: 49, feed_strength: 25, fertiliser_id: 'gg', feed_tip: '' }); // prettier-ignore
  fake.loginSeconds = 365 * 24 * 3600;
  await open(page, '2027-03-01T08:00:00Z');
  await page.getByRole('navigation').getByRole('link', { name: /Today/ }).click();
  const mix = 'Mix 1.25 ml of GreenGrow into 1 litre of water. Give about 300 ml, on damp soil.';
  // On phones the jobs are behind the plant's photo.
  const openJobs = async () => {
    if (!onPhone(page)) return;
    await page.getByRole('button', { name: /^Other jobs/ }).click();
    await tile(page, 'Lily').click();
    await expect(page.getByRole('dialog', { name: 'Lily' })).toContainText('Clean leaves');
  };
  await openJobs();
  await expect(page.getByRole('listitem').filter({ hasText: mix })).toBeVisible();
  if (onPhone(page)) await button(page, 'Close this window').click();
  await button(page, 'Log care').click();
  await page.getByLabel('What you did').selectOption('Fertilise');
  await expect(page.getByRole('dialog').getByText(mix)).toBeVisible();
  await button(page, 'Save').click();
  await expect(page.getByText('Lily: fertilise done')).toBeVisible();
  if (onPhone(page)) {
    await tile(page, 'Lily').click();
    await expect(page.getByRole('dialog', { name: 'Lily' })).toContainText('Clean leaves');
  }
  await expect(page.getByRole('listitem').filter({ hasText: mix })).toBeHidden();
  if (onPhone(page)) await button(page, 'Close this window').click();
  await page.getByRole('navigation').getByRole('link', { name: 'Plants' }).click();
  await expect(title(page, 'Plants')).toBeVisible();
  await page.getByRole('link', { name: /Lily/ }).click();
  await expect(schedule(page, 'Fertilise')).toContainText('19 Apr');
});

test('change a feeding plan: suggestion, months, amount', async ({ page }) => {
  plant('ivy', 'Curly ivy', 'English ivy');
  await open(page);
  await page.getByRole('link', { name: /Curly ivy/ }).click();
  await expect(page.getByText('Suggested feeding for English ivy:')).toBeVisible();
  await accessible(page);
  await fits(page);
  await button(page, 'Change, Fertilise').click();
  await button(page, 'Fill in the suggested plan').click();
  await button(page, 'Oct').click();
  for (const month of ['Mar', 'Apr', 'May']) await button(page, month).click();
  await button(page, 'Save').click();
  await expect(page.getByText('Choose at least one month.')).toBeVisible();
  await button(page, 'Apr').click();
  await page.getByLabel('Fertiliser', { exact: true }).selectOption('Add a fertiliser…');
  await page.getByLabel('Fertiliser name').fill('GreenGrow');
  await page.getByLabel('Label’s dose for 1 litre of water').fill('2,5');
  await page.getByLabel('Mixed feed to give, in ml (optional)').fill('200');
  await expect(page.getByText(/Mix 1.25 ml of GreenGrow.*about 200 ml/)).toBeVisible();
  await accessible(page);
  await fits(page);
  await button(page, 'Save').click();
  await expect(schedule(page, 'Fertilise')).toContainText('Every 30 days, April');
  await expect(schedule(page, 'Fertilise')).toContainText('1 Apr 2027');
  await expect(page.getByText('Suggested feeding for English ivy:')).toBeHidden();
  await expect
    .poll(() => planRow('ivy-fertilise'))
    .toMatchObject({ active_months: [4], feed_strength: 50, feed_ml: 200 });
  expect([...fake.tables.fertilisers!.values()]).toMatchObject([{ name: 'GreenGrow', label_dose: 2.5 }]); // prettier-ignore
});

test('a task of your own: add it, log it, remove it', async ({ page }) => {
  plant('ivy', 'Curly ivy', 'English ivy');
  await open(page);
  await page.getByRole('link', { name: /Curly ivy/ }).click();
  await button(page, 'Add a task').click();
  await button(page, 'Save').click();
  await expect(page.getByText('Name the task.')).toBeVisible();
  await page.getByLabel('Task name').fill('Turn the pot');
  await page.getByLabel('Days between, in winter').fill('14');
  await page.getByLabel('Days between, in summer').fill('7');
  await button(page, 'Save').click();
  await expect(page.getByText('Curly ivy: turn the pot added')).toBeVisible();
  await expect(schedule(page, 'Turn the pot: today')).toBeVisible();

  await button(page, onPhone(page) ? 'Log care' : 'Log other care').click();
  await page.getByLabel('What you did').selectOption('Turn the pot');
  await button(page, 'Save').click();
  await expect(page.getByText('Curly ivy: turn the pot done')).toBeVisible();
  await expect(schedule(page, 'Turn the pot: in 14 days')).toBeVisible();

  await button(page, 'Change, Turn the pot').click();
  await button(page, 'Remove this task').click();
  await expect(schedule(page, 'Turn the pot')).toBeHidden();
  await button(page, 'Undo').click();
  await expect(schedule(page, 'Turn the pot: in 14 days')).toBeVisible();

  await button(page, 'Change, Clean leaves').click();
  await button(page, 'Remove this task').click();
  await expect(schedule(page, 'Clean leaves')).toBeHidden();
  await button(page, 'Add a task').click();
  await page.getByLabel('Task', { exact: true }).selectOption('Clean leaves');
  await button(page, 'Save').click();
  await expect(schedule(page, 'Clean leaves: today')).toBeVisible();
  await expect.poll(() => planRow('ivy-clean').deleted_at).toBeNull(); // the same task, brought back
});

test('a feeding plan the server refuses is undone completely', async ({ page }) => {
  plant('lily', 'Lily', 'Peace lily');
  await open(page);
  fake.refuses.add('care_plans');
  await page.getByRole('link', { name: /Lily/ }).click();
  await button(page, 'Use this feeding plan').click();
  await expect(page.getByText('A change couldn’t be saved, so it was undone.')).toBeVisible();
  await expect(schedule(page, 'Fertilise')).toContainText('Every 30 days, March to October');
  await expect(button(page, 'Use this feeding plan')).toBeVisible();
});

test('the Schedule tab shows the days ahead', async ({ page }) => {
  await open(page);
  const tab = page.getByRole('navigation').getByRole('link', { name: 'Schedule' });
  await tab.click();
  await expect(page.getByText('Add a plant to see its care in the days ahead.')).toBeVisible();
  plant('ivy', 'Curly ivy', 'English ivy');
  await page.reload();
  await expect(title(page, onPhone(page) ? 'Next 7 days' : 'Next 21 days')).toBeVisible();
  await expect(tab).toHaveAttribute('aria-current', 'page');
  await expect(page.getByRole('main')).toContainText('Curly ivy');
  await expect(page.getByText('Soil check, estimate')).toBeVisible();
  await accessible(page);
  await fits(page);
});

test('the Schedule tab lists other care, with plants that share a task together', async ({
  page,
}) => {
  plant('ivy', 'Curly ivy', 'English ivy');
  plant('lily', 'Lily', 'Peace lily');
  const task = (id: string, plant_id: string, change: object) =>
    row('care_plans', { id, plant_id, summer_days: 14, winter_days: 14, active_months: [], ...change }); // prettier-ignore
  task('ivy-pest', 'ivy', { task_type: 'pest_check', start_on: '2026-12-21' });
  task('lily-turn', 'lily', { task_type: 'custom', custom_label: 'Turn the pot', start_on: '2026-12-24' }); // prettier-ignore
  row('plant_jobs', { id: 'mites', plant_id: 'ivy', label: 'Check for mites' });
  await open(page);
  await page.getByRole('navigation').getByRole('link', { name: 'Schedule' }).click();
  if (onPhone(page)) {
    await expect(page.getByRole('listitem')).toHaveCount(0);
    await button(page, 'Other care').click();
    await expect(title(page, 'Other care')).toBeVisible();
  } else await expect(page.getByRole('heading', { level: 2, name: 'Other care' })).toBeVisible();
  await expect(page.getByRole('listitem')).toHaveText([
    'Pest checkCurly ivy2 days late',
    'Turn the potLilyTomorrow',
    'Clean leavesAll plants15 Jan 2027',
    'FertiliseAll plants1 Mar 2027',
  ]);
  await accessible(page);
  await fits(page);

  // Logging it moves it to its next date.
  await button(page, 'Log care').click();
  await page.getByLabel('Plant', { exact: true }).selectOption('Curly ivy');
  await page.getByLabel('What you did').selectOption('Pest check');
  await button(page, 'Save').click();
  await expect(page.getByRole('listitem').filter({ hasText: 'Pest check' })).toContainText(
    'In 14 days',
  );
});
