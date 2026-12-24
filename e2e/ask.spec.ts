import { expect, test, type Page } from '@playwright/test';
import { FakeSupabase } from './support/fakeSupabase';
import { accessible, button, fits, part, title } from './support/page';

const EMAIL = 'aon@example.com';
const PASSWORD = 'pothos-ivy-lily';
const AT = '2026-12-01T00:00:00Z';
const ANSWER = {
  answer: 'The soil most likely stays wet for too long. It was watered twice in four days.',
  confidence: 'medium',
  do_now: ['Let the top half of the soil dry out.', 'Take off the yellow leaves.'],
  watch_for: ['More yellow leaves near the soil'],
  job: 'Check the roots for rot',
  schedule: { task: 'water', summer_days: 7, winter_days: 12 },
};
// A 2 x 2 pixel picture.
const PHOTO = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAIAAAD91JpzAAAAEElEQVR4nGMI7TAGIgYIBQAeVgRBBK86PAAAAABJRU5ErkJggg==', 'base64'); // prettier-ignore
let fake: FakeSupabase;

function row(table: string, fields: { id: string; [column: string]: unknown }) {
  (fake.tables[table] ??= new Map()).set(fields.id, { org_id: 'home-1', deleted_at: null, created_at: AT, updated_at: AT, ...fields }); // prettier-ignore
}
const only = (table: string) => [...(fake.tables[table]?.values() ?? [])][0];
const sheet = (page: Page) => page.getByRole('dialog', { name: 'Ask about Curly ivy' });
const ask = async (page: Page, question: string) => {
  await page.getByLabel('Your question').fill(question);
  await button(page, 'Ask').click();
};

test.beforeEach(async ({ page }) => {
  fake = await new FakeSupabase(page).start();
  fake.users.set(EMAIL, { password: PASSWORD, confirmed: true });
  fake.households.set(EMAIL, { id: 'home-1', name: 'Our home' });
  fake.reply = { answer: ANSWER };
  row('plants', { id: 'ivy', name: 'Curly ivy', species: 'English ivy', dry_to: 'top', sort_order: 0, notes: 'By the door' }); // prettier-ignore
  row('care_plans', { id: 'water', plant_id: 'ivy', task_type: 'water', summer_days: 5, winter_days: 7, start_on: '2026-12-23', active_months: [] }); // prettier-ignore
  row('care_events', { id: 'e', plant_id: 'ivy', care_plan_id: 'water', plant_job_id: null, task_type: 'water', outcome: 'done', done_on: '2026-12-22', amount_ml: 250, notes: '', logged_at: AT }); // prettier-ignore
  await page.goto('/log-in');
  await page.getByRole('textbox', { name: 'Email' }).fill(EMAIL);
  await page.getByLabel('Password', { exact: true }).fill(PASSWORD);
  await button(page, 'Log in').click();
  await page.getByRole('navigation').getByRole('link', { name: 'Plants' }).click();
  await page.getByRole('main').getByRole('link', { name: 'Curly ivy' }).click();
  await expect(title(page, 'Curly ivy')).toBeVisible();
  await fits(page);
  await button(page, 'Ask, Curly ivy').click();
  await expect(sheet(page)).toBeVisible();
});

for (const colorScheme of ['light', 'dark'] as const)
  test(`ask with a photo, then use the offers, in ${colorScheme}`, async ({ page }) => {
    await page.emulateMedia({ colorScheme });
    await expect(page.getByText('go to Anthropic')).toBeVisible();
    await accessible(page);
    await fits(page);
    await button(page, 'Agree and continue').click();

    await button(page, 'Ask').click();
    await expect(page.getByText('Type your question.')).toBeVisible();
    const chooser = page.waitForEvent('filechooser');
    await button(page, 'Add a photo').click();
    await (await chooser).setFiles({ name: 'leaf.png', mimeType: 'image/png', buffer: PHOTO });
    await expect(page.getByLabel('Your photo')).toBeVisible();
    await accessible(page);
    await fits(page);
    await ask(page, 'Why are the leaves yellow?');

    await expect(sheet(page).getByText(ANSWER.answer)).toBeVisible();
    await expect(page.getByText('Not certain. AI can be wrong')).toBeVisible();
    await expect(page.getByLabel('The photo you asked about')).toBeVisible();
    await accessible(page);
    await fits(page);
    expect(fake.asked).toHaveLength(1);
    const { photoPath, facts } = fake.asked[0];
    expect(fake.photos.has(photoPath)).toBe(true);
    expect(facts).toContain('Type: English ivy');
    expect(facts).toContain('2026-12-22: Watered, 250 ml');

    // Nothing changes until an offer is pressed.
    expect(only('care_plans')).toMatchObject({ winter_days: 7 });
    await button(page, 'Add this job').click();
    await expect(page.getByText('Added to the jobs')).toBeVisible();
    await expect.poll(() => only('plant_jobs')?.label).toBe(ANSWER.job);
    await button(page, 'Change the schedule').click();
    await expect.poll(() => only('care_plans')).toMatchObject({ summer_days: 7, winter_days: 12 });
    await button(page, 'Undo, Change the schedule').click();
    await expect.poll(() => only('care_plans')).toMatchObject({ summer_days: 5, winter_days: 7 });
    await button(page, 'Save to the notes').click();
    await expect.poll(() => only('plants')?.notes).toMatch(/^By the door\n\n\d+ \w+: The soil/);
    await accessible(page);
    await button(page, 'Close this window').click();

    await part(page, 'Log');
    await button(page, 'Open, Why are the leaves yellow?').click();
    await expect(page.getByText('Added to the jobs')).toBeVisible();
    await button(page, 'Delete question').click();
    await expect(page.getByRole('heading', { name: 'Questions' })).toBeHidden();
    await expect.poll(() => only('plant_questions')?.deleted_at).toBeTruthy();
    await button(page, 'Undo').click();
    await expect(page.getByRole('heading', { name: 'Questions' })).toBeVisible();
    await accessible(page);
    await fits(page);
  });

test('the monthly limit is explained, and the question is kept', async ({ page }) => {
  await button(page, 'Agree and continue').click();
  fake.reply = { error: 'limit' };
  await ask(page, 'Is it thirsty?');
  await expect(page.getByText(/This month’s questions are used up. You can ask again from 1 /)).toBeVisible(); // prettier-ignore
  await expect(page.getByLabel('Your question')).toHaveValue('Is it thirsty?');
  await accessible(page);
  await fits(page);
});

test('an answer that can’t be used shows as a problem, and a new try is a new question', async ({
  page,
}) => {
  await button(page, 'Agree and continue').click();
  fake.reply = { error: 'failed' };
  await ask(page, 'Is it thirsty?');
  await expect(page.getByText('No answer came back.')).toBeVisible();
  fake.reply = { answer: ANSWER };
  await button(page, 'Try again').click();
  await expect(sheet(page).getByText(ANSWER.answer)).toBeVisible();
  expect(fake.asked[1].id).not.toBe(fake.asked[0].id);
});

test('after a lost connection, trying again sends the same question', async ({ page }) => {
  await button(page, 'Agree and continue').click();
  await page.route('**/functions/v1/ask-plant', async (route) => {
    if (route.request().method() === 'OPTIONS') return route.fallback();
    fake.asked.push(route.request().postDataJSON());
    await route.abort('connectionreset');
  });
  await ask(page, 'Is it thirsty?');
  await expect(page.getByText('because the connection failed')).toBeVisible();
  await accessible(page);
  await page.unroute('**/functions/v1/ask-plant');
  await button(page, 'Try again').click();
  await expect(sheet(page).getByText(ANSWER.answer)).toBeVisible();
  expect(fake.asked).toHaveLength(2);
  expect(fake.asked[1].id).toBe(fake.asked[0].id);
});

test('the notice is shown once', async ({ page }) => {
  await button(page, 'Cancel').click();
  await expect(sheet(page)).toBeHidden();
  await button(page, 'Ask, Curly ivy').click();
  await button(page, 'Agree and continue').click();
  await button(page, 'Close this window').click();
  await button(page, 'Ask, Curly ivy').click();
  await expect(page.getByLabel('Your question')).toBeVisible();
});
