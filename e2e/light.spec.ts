import { expect, test } from '@playwright/test';
import { FakeSupabase } from './support/fakeSupabase';
import { accessible, button, fits, part, title } from './support/page';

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

const row = () => [...(fake.tables.plants?.values() ?? [])][0];

test('a plant shows its light needs, and a note when its spot doesn’t suit it', async ({
  page,
}) => {
  const choose = (group: string, name: string) =>
    page.getByRole('group', { name: group }).getByRole('button', { name, exact: true }).click();

  await button(page, 'Add plant').click();
  await page.getByLabel('Name', { exact: true }).fill('Hall tree');
  await page.getByLabel('Type').fill('Money tree');
  await button(page, 'Save').click();
  await expect(title(page, 'Hall tree')).toBeVisible();
  await expect.poll(() => row()?.name).toBe('Hall tree');
  expect(row()).not.toHaveProperty('light'); // only sent once someone sets it

  await part(page, 'Light');
  await expect(page.getByText('Low light or direct sun')).toBeVisible();
  await button(page, 'Change, light').click();
  await expect(page.getByRole('dialog', { name: 'Light' })).toBeVisible();
  await choose('Light where it stands', 'Low');
  await expect(page.getByText('By a north window')).toBeVisible();
  await accessible(page);
  await fits(page);
  await button(page, 'Save').click();
  const note = page.getByText('Needs brighter light than this spot');
  await expect(note).toBeVisible();
  // The needs still come from its type, so only the spot is sent.
  await expect.poll(() => row()?.light).toBe('low');
  expect(row()).not.toHaveProperty('light_best');
  await accessible(page);
  await fits(page);

  // It is a note, not a task: Today only asks for the soil check.
  await page.getByRole('navigation').getByRole('link', { name: /^Today/ }).click(); // prettier-ignore
  await expect(page.getByText(/1 plant/).first()).toBeVisible();
  await expect(note).toBeHidden();
  await page.goBack();

  await part(page, 'Light');
  await button(page, 'Change, light').click();
  await button(page, 'Change what it needs').click();
  await accessible(page);
  await choose('Darkest it copes with', 'Direct sun');
  await button(page, 'Save').click();
  await expect(page.getByText('This can’t be brighter than the best light.')).toBeVisible();
  await choose('Darkest it copes with', 'Low');
  await button(page, 'Save').click();
  await expect(note).toBeHidden();
  await expect(page.getByText('It copes here. Bright light suits it best.')).toBeVisible();
  await expect.poll(() => row()?.light_lowest).toBe('low');

  await button(page, 'Undo').click();
  await expect(note).toBeVisible();
  await expect.poll(() => row()?.light_best).toBeNull();
});
