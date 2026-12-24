import { expect, test, type Page } from '@playwright/test';
import { FakeSupabase } from './support/fakeSupabase';
import { accessible, button, fits, openSettings, part, title } from './support/page';

const EMAIL = 'aon@example.com';
const PASSWORD = 'pothos-ivy-lily';
let fake: FakeSupabase;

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
});

/** A real picture, made by the browser. */
async function picture(page: Page, color: string) {
  const url = await page.evaluate((fill) => {
    const canvas = document.createElement('canvas');
    canvas.width = 2000;
    canvas.height = 1000;
    const pen = canvas.getContext('2d')!;
    pen.fillStyle = fill;
    pen.fillRect(0, 0, 2000, 1000);
    return canvas.toDataURL('image/png');
  }, color);
  return url;
}
async function pick(page: Page, press: string, file: { name: string; type: string; body: Buffer }) {
  const chooser = page.waitForEvent('filechooser');
  await button(page, press).click();
  await (await chooser).setFiles({ name: file.name, mimeType: file.type, buffer: file.body });
}
const png = (url: string) => Buffer.from(url.split(',')[1]!, 'base64');
const plantsFile = (plants: object[]) => ({
  name: 'plants.json',
  type: 'application/json',
  body: Buffer.from(JSON.stringify({ sabza: 1, plants })),
});
const saved = () => [...(fake.tables.plants?.values() ?? [])];

test('add a plant with its schedule, change it, archive it', async ({ page }) => {
  await expect(page.getByText('No plants here yet')).toBeVisible();
  await accessible(page);
  await button(page, 'Add plant').click();
  await expect(page.getByRole('dialog', { name: 'Add plant' })).toBeVisible();
  await page.getByLabel('Soil check in winter (days)').fill('0');
  await button(page, 'Save').click();
  await expect(page.getByText('Give the plant a name.')).toBeVisible();
  await expect(page.getByLabel('Name', { exact: true })).toBeFocused();
  await expect(page.getByText('Enter a number of days from 1 to 90.')).toBeVisible();
  await accessible(page);

  await page.getByLabel('Name', { exact: true }).fill('Curly ivy');
  await page.getByLabel('Type').fill('English ivy');
  await page.getByLabel('Soil check in winter (days)').fill('8');
  await page
    .getByRole('group', { name: 'Condition' })
    .getByRole('button', { name: 'Fair' })
    .click();
  await button(page, 'Save').click();
  await expect(title(page, 'Curly ivy')).toBeVisible();
  await expect(page.getByText('Curly ivy added')).toBeVisible();
  await expect(page.getByText('Check soil today')).toBeVisible();
  await expect(page.getByText(/Every 8 days in winter, 7 in summer/)).toBeVisible();
  await expect(page.getByText(/Fair condition/)).toBeVisible();
  await accessible(page);
  await fits(page);
  await expect.poll(() => fake.tables.care_plans?.size).toBe(6);

  await part(page, 'Details');
  await button(page, 'Edit').click();
  await page.getByLabel('Place').fill('Kitchen');
  await page.getByLabel('Soil check in summer (days)').fill('4');
  await button(page, 'Save').click();
  await expect(page.getByText('Kitchen')).toBeVisible();
  await part(page, 'Schedule');
  await expect(page.getByText(/4 in summer/)).toBeVisible();
  await button(page, 'Undo').click();
  await expect(page.getByText(/7 in summer/)).toBeVisible();
  await part(page, 'Details');
  await expect(page.getByText('Not set')).toBeVisible();
  await expect(page.getByText('Kitchen')).toBeHidden();

  await part(page, 'Details');
  await button(page, 'Edit').click();
  await button(page, 'Archive plant').click();
  await expect(page.getByRole('heading', { name: 'Archived' })).toBeVisible();
  await page.getByRole('link', { name: 'All plants' }).click();
  await expect(page.getByText('No plants here yet')).toBeVisible();
  await button(page, 'Show archived plants').click();
  await expect(page.getByRole('link', { name: /Curly ivy/ })).toBeVisible();
  await button(page, 'Undo').click();
  await expect(page.getByRole('link', { name: /Curly ivy.*Check soil today/ })).toBeVisible();
});

test('undo adding a plant', async ({ page }) => {
  await button(page, 'Add plant').click();
  await page.getByLabel('Name', { exact: true }).fill('Mistake');
  await button(page, 'Save').click();
  await button(page, 'Undo').click();
  await expect(title(page, 'Plants')).toBeVisible();
  await expect(page.getByText('No plants here yet')).toBeVisible();
  await expect.poll(() => saved()[0]?.deleted_at).toBeTruthy();
});

test('a photo is shrunk, saved, and still there offline', async ({ page }) => {
  await button(page, 'Add plant').click();
  await page.getByLabel('Name', { exact: true }).fill('Money tree');
  await button(page, 'Save').click();
  await expect(title(page, 'Money tree')).toBeVisible();

  await part(page, 'Details');
  await pick(page, 'Add photo', { name: 'a.heic', type: 'image/heic', body: Buffer.from('no') });
  await expect(page.getByText('That photo can’t be opened here.')).toBeVisible();

  const body = png(await picture(page, 'green'));
  await pick(page, 'Add photo', { name: 'tree.png', type: 'image/png', body });
  const photo = page.getByRole('img', { name: 'Money tree' });
  await expect(photo).toBeVisible();
  await expect.poll(() => fake.photos.size).toBe(1);
  await expect.poll(() => saved()[0]?.main_photo_path).toBe([...fake.photos.keys()][0]);
  const width = await page.evaluate(
    async (b64) => {
      const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
      return (await createImageBitmap(new Blob([bytes], { type: 'image/jpeg' }))).width;
    },
    [...fake.photos.values()][0]!.toString('base64'),
  );
  expect(width).toBe(1400);

  fake.offline = true;
  await page.reload();
  await expect(title(page, 'Money tree')).toBeVisible();
  await expect(photo).toBeVisible();
});

test('import plants once, with their schedule, jobs and photo', async ({ page }) => {
  const photo = await picture(page, 'teal');
  const plants = [
    { name: 'Peace lily', species: 'Peace lily', location: 'Hall', plans: { water: { summerDays: 5, winterDays: 6 }, pest_check: { startOn: '2027-01-06', boost: { days: 7, until: '2027-01-23' } } }, jobs: ['Cut the brown stalks'], photo }, // prettier-ignore
    { name: 'Rubber plant', condition: 'good', condition_on: '2026-12-23', dry_to: 'half' },
  ];
  await pick(page, 'Import plants', { name: 'x.json', type: 'application/json', body: Buffer.from('{}') }); // prettier-ignore
  await expect(page.getByText('That isn’t a Sabza plants file.')).toBeVisible();

  await pick(page, 'Import plants', plantsFile(plants));
  await expect(page.getByRole('dialog', { name: 'Add 2 plants?' })).toBeVisible();
  await accessible(page);
  await button(page, 'Add 2 plants').click();
  await expect(page.getByText('2 plants added')).toBeVisible();
  await expect(page.getByRole('listitem')).toHaveCount(2);
  await fits(page);
  await expect.poll(() => fake.photos.size).toBe(1);
  await expect.poll(() => fake.tables.care_plans?.size).toBe(12);
  expect([...fake.tables.care_plans!.values()]).toContainEqual(
    expect.objectContaining({ task_type: 'pest_check', start_on: '2027-01-06', boost_days: 7 }),
  );

  await pick(page, 'Import plants', plantsFile(plants));
  await expect(page.getByText('Those plants are already here.')).toBeVisible();

  await page.getByLabel('Search name, type or place').fill('hall');
  await expect(page.getByRole('listitem')).toHaveCount(1);
  await page.getByRole('link', { name: /Peace lily/ }).click();
  await expect(page.getByText('Cut the brown stalks')).toBeVisible();
  await part(page, 'Schedule');
  await expect(page.getByText(/Every 6 days in winter, 5 in summer/)).toBeVisible();
});

test('plants added offline are sent later, and log-out warns about them', async ({ page }) => {
  fake.offline = true;
  await button(page, 'Add plant').click();
  await page.getByLabel('Name', { exact: true }).fill('Offline fern');
  await button(page, 'Save').click();
  await expect(title(page, 'Offline fern')).toBeVisible();
  await page
    .getByRole('navigation')
    .getByRole('link', { name: /^Today/ })
    .click();
  await openSettings(page);
  await button(page, 'Log out').click();
  await expect(page.getByRole('alert').filter({ hasText: 'haven’t been sent yet' })).toBeVisible(); // prettier-ignore
  await button(page, 'Stay logged in').click();
  fake.offline = false;
  await expect.poll(() => saved().length, { timeout: 40_000 }).toBe(1);
});

test('a plant that isn’t there says so', async ({ page }) => {
  await page.goto('/plants/nothing');
  await expect(title(page, 'That plant isn’t here')).toBeVisible();
});
