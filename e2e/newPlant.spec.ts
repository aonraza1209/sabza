import { expect, test, type Page } from '@playwright/test';
import { FakeSupabase } from './support/fakeSupabase';
import { accessible, button, fits, part, title } from './support/page';

const EMAIL = 'aon@example.com';
const PASSWORD = 'pothos-ivy-lily';
// A 2 x 2 pixel picture.
const PHOTO = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAIAAAD91JpzAAAAEElEQVR4nGMI7TAGIgYIBQAeVgRBBK86PAAAAABJRU5ErkJggg==', 'base64'); // prettier-ignore
const MARANTA = { common: 'Prayer plant', scientific: 'Maranta leuconeura', confidence: 'high', why: 'Red veins on patterned leaves.', score: 0.82 }; // prettier-ignore
const CALATHEA = { common: 'Peacock plant', scientific: 'Goeppertia makoyana', confidence: null, why: '', score: 0.44 }; // prettier-ignore
const names = (check: string, ...matches: object[]) => ({ result: { photo: 'clear', tip: '', check, matches } }); // prettier-ignore
const PLAN = {
  known: true,
  about: 'A low plant that folds its leaves at night.',
  safety: 'Not known to be harmful to children, cats or dogs.',
  water: { summer_days: 4, winter_days: 6, dry_to: 'top' },
  soil: 'A light mix that holds moisture.',
  repot_days: 730,
  feed: { product: 'Balanced liquid feed', strength: '50', days: 30, months: [3, 4, 5, 6, 7, 8], tip: '' }, // prettier-ignore
  prune: null,
  pruning: 'Cut off brown leaves at the base.',
  light: {
    best: 'medium',
    lowest: 'low',
    strongest: 'bright',
    tip: 'Direct sun fades the leaves.',
  },
};
let fake: FakeSupabase;

const rows = (table: string) => [...(fake.tables[table]?.values() ?? [])];
const option = (page: Page, name: string | RegExp) => page.getByRole('radio', { name });
/** The page behind has a button with the same words. */
const approve = (page: Page) =>
  page
    .getByRole('dialog', { name: 'Check the care plan' })
    .getByRole('button', { name: 'Add plant' });
async function pick(page: Page, press: string, body = PHOTO) {
  const chooser = page.waitForEvent('filechooser');
  await button(page, press).click();
  await (await chooser).setFiles({ name: 'p.png', mimeType: 'image/png', buffer: body });
}

test.beforeEach(async ({ page }) => {
  fake = await new FakeSupabase(page).start();
  fake.users.set(EMAIL, { password: PASSWORD, confirmed: true });
  fake.households.set(EMAIL, { id: 'home-1', name: 'Our home' });
  await page.goto('/log-in');
  await page.getByRole('textbox', { name: 'Email' }).fill(EMAIL);
  await page.getByLabel('Password', { exact: true }).fill(PASSWORD);
  await button(page, 'Log in').click();
  await page.getByRole('navigation').getByRole('link', { name: 'Plants' }).click();
  await expect(title(page, 'Plants')).toBeVisible();
  await button(page, 'Add plant').click();
  await button(page, 'Use a photo').click();
  await expect(page.getByText('to Pl@ntNet, a plant identification service')).toBeVisible();
});

for (const colorScheme of ['light', 'dark'] as const)
  test(`name a plant, change its draft, then add it, in ${colorScheme}`, async ({ page }) => {
    await page.emulateMedia({ colorScheme });
    await accessible(page);
    await fits(page);
    await button(page, 'Agree and continue').click();
    await accessible(page);
    fake.drafts = [names('agree', MARANTA, CALATHEA), { result: PLAN }];
    await pick(page, 'Choose a photo');

    await expect(page.getByText('Claude and Pl@ntNet both think')).toBeVisible();
    await expect(option(page, /Prayer plant.*Claude: fairly sure\. Pl@ntNet: 82%/s)).toBeChecked();
    await accessible(page);
    await fits(page);
    expect(fake.drafted[0]).toMatchObject({ step: 'identify', orgId: 'home-1' });
    expect(fake.drafted[0].photo).toMatch(/^\/9j\//);
    await page
      .getByRole('group', { name: 'Light where it stands' })
      .getByRole('button', { name: 'Medium' })
      .click();
    await button(page, 'Draft a care plan').click();

    await expect(page.getByRole('dialog', { name: 'Check the care plan' })).toBeVisible();
    expect(fake.drafted[1]).toMatchObject({ step: 'plan', name: 'Prayer plant', scientific: 'Maranta leuconeura', light: 'medium' }); // prettier-ignore
    await expect(page.getByText(PLAN.about)).toBeVisible();
    await expect(page.getByText(PLAN.safety)).toBeVisible();
    await expect(
      page.getByText(/Check the soil every 6 days in winter, 4 in summer/),
    ).toBeVisible();
    await accessible(page);
    await fits(page);
    expect(rows('plants')).toHaveLength(0); // nothing is saved without approval

    await page.getByLabel('Name', { exact: true }).fill('Hall maranta');
    await button(page, 'Change, Water').click();
    await page.getByLabel('Soil check in winter (days)').fill('0');
    await button(page, 'Close, Water').click();
    await approve(page).click();
    // The part with the problem opens by itself.
    await expect(page.getByText('Enter a number of days from 1 to 90.')).toBeVisible();
    expect(rows('plants')).toHaveLength(0);
    await page.getByLabel('Soil check in winter (days)').fill('8');
    await button(page, 'Change, Fertiliser').click();
    await button(page, 'Change, Light').click();
    await button(page, 'Change, Pot').click();
    await page.getByLabel('Pot width (cm)').fill('15');
    await accessible(page);
    await fits(page);
    await button(page, 'Close, Fertiliser').click();
    await expect(page.getByText(/Give about 300 ml/)).toBeVisible();
    await approve(page).click();

    await expect(title(page, 'Hall maranta')).toBeVisible();
    await expect(page.getByRole('img', { name: 'Hall maranta' })).toBeVisible();
    await expect
      .poll(() => rows('plants')[0])
      .toMatchObject({
        species: 'Prayer plant (Maranta leuconeura)',
        about: PLAN.about,
        safety: PLAN.safety,
        soil: PLAN.soil,
        pruning: PLAN.pruning,
        light: 'medium',
        light_best: 'medium',
        pot_width_cm: 15,
      });
    await expect.poll(() => fake.photos.size).toBe(1);
    await expect.poll(() => rows('care_plans').length).toBe(5); // no pruning
    const plans = rows('care_plans');
    expect(plans.find((p) => p.task_type === 'water')).toMatchObject({ winter_days: 8, summer_days: 4 }); // prettier-ignore
    expect(plans.find((p) => p.task_type === 'fertilise')).toMatchObject({ feed_strength: 50, summer_days: 30, active_months: [3, 4, 5, 6, 7, 8] }); // prettier-ignore

    await part(page, 'Details');
    await expect(page.getByText(PLAN.soil)).toBeVisible();
    await accessible(page);
    await fits(page);
    await button(page, 'Edit').click();
    await page.getByLabel('Children and pets').fill('');
    await button(page, 'Save').click();
    await expect(page.getByText(PLAN.safety)).toBeHidden();
    await button(page, 'Undo').click();
    await expect(page.getByText(PLAN.safety)).toBeVisible();
  });

test('when the two disagree, nothing is chosen until the person does', async ({ page }) => {
  await button(page, 'Agree and continue').click();
  fake.drafts = [names('differ', MARANTA, CALATHEA), { result: PLAN }];
  await pick(page, 'Choose a photo');
  await expect(page.getByText('Claude and Pl@ntNet disagree.')).toBeVisible();
  for (const each of await page.getByRole('radio').all()) await expect(each).not.toBeChecked();
  await expect(button(page, 'Draft a care plan')).toBeHidden();
  await accessible(page);
  await option(page, /Peacock plant/).click();
  await button(page, 'Draft a care plan').click();
  await expect(page.getByText('disagreed on the name, so check it once more')).toBeVisible();
  await accessible(page);
  await button(page, 'Choose another name').click();
  await expect(option(page, /Peacock plant/)).toBeChecked();
  await button(page, 'Close this window').click();
  await expect(page.getByText('No plants here yet')).toBeVisible();
  expect(rows('plants')).toHaveLength(0);
});

test('an unclear photo asks for a better one, or for the name', async ({ page }) => {
  await button(page, 'Agree and continue').click();
  fake.drafts = [
    { result: { photo: 'unclear', tip: 'Stand closer to the leaves.', check: 'unchecked', matches: [] } }, // prettier-ignore
    { result: { ...PLAN, known: false, about: '' } },
    { result: PLAN },
  ];
  await pick(page, 'Choose a photo');
  await expect(page.getByText('That photo isn’t clear enough to tell. Stand closer')).toBeVisible();
  await accessible(page);
  await fits(page);
  await button(page, 'Draft a care plan').click();
  await expect(page.getByText('Type the plant’s name.')).toBeVisible();
  await page.getByLabel('The plant’s name').fill('Blorp');
  await button(page, 'Draft a care plan').click();
  await expect(page.getByText('doesn’t know a plant called Blorp')).toBeVisible();
  await page.getByLabel('The plant’s name').fill('Peace lily');
  await button(page, 'Draft a care plan').click();
  // Sabza's own figures, not the AI's.
  await expect(page.getByText(/Every 49 days, March to August/)).toBeVisible();
  await expect(
    page.getByText('Sabza’s own sources give the light and fertiliser plan.'),
  ).toBeVisible();
});

test('the limit is explained, and a lost connection doesn’t cost twice', async ({ page }) => {
  await button(page, 'Agree and continue').click();
  fake.drafts = [{ error: 'limit' }];
  await pick(page, 'Choose a photo');
  await expect(page.getByText('This month’s AI budget is used up.')).toBeVisible();
  await accessible(page);
  const cut = '**/functions/v1/new-plant';
  await page.route(cut, async (route) => {
    if (route.request().method() === 'OPTIONS') return route.fallback();
    fake.drafted.push(route.request().postDataJSON());
    await route.abort('connectionreset');
  });
  await button(page, 'Try again').click();
  await expect(page.getByText('because the connection failed')).toBeVisible();
  await page.unroute(cut);
  fake.drafts = [names('unchecked', { ...MARANTA, score: null })];
  await button(page, 'Try again').click();
  await expect(page.getByText('Pl@ntNet couldn’t check the name this time.')).toBeVisible();
  const [first, lost, again] = fake.drafted.map((d) => d.id);
  expect(lost).not.toBe(first);
  expect(again).toBe(lost);
});
