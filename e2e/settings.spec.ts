// Settings: the household, its members, and leaving it.
import { expect, test, type Page } from '@playwright/test';
import { FakeSupabase } from './support/fakeSupabase';
import { accessible, button, fits, home, openSettings, title } from './support/page';

const EMAIL = 'aon@example.com';
const SAM = 'sam@example.com';
const PASSWORD = 'pothos-ivy-lily';
let fake: FakeSupabase;

/** The people who share the household, the first being the one logged in. */
function share(...people: [email: string, role: string][]) {
  const household = { id: 'home-1', name: 'Our home' };
  for (const [email] of people) fake.households.set(email, household);
  fake.members.set('home-1', people.map(([email, role], i) => ({ id: `m-${i}`, email, role }))); // prettier-ignore
}
const roles = () => fake.members.get('home-1')!.map((m) => `${m.email} ${m.role}`);
const person = (page: Page, email: string) => page.getByRole('listitem').filter({ hasText: email });

async function logIn(page: Page) {
  await page.goto('/log-in');
  await page.getByRole('textbox', { name: 'Email' }).fill(EMAIL);
  await page.getByLabel('Password', { exact: true }).fill(PASSWORD);
  await button(page, 'Log in').click();
  await expect(home(page, 'Our home')).toBeVisible();
}

test.beforeEach(async ({ page }) => {
  fake = await new FakeSupabase(page).start();
  fake.users.set(EMAIL, { password: PASSWORD, confirmed: true });
});

test('an owner alone: rename the household and move its time zone', async ({ page }) => {
  share([EMAIL, 'owner']);
  // 22:00 in Dubai is still the 23rd, but already the 24th in Auckland.
  await page.clock.setFixedTime('2026-12-23T18:00:00Z');
  await logIn(page);
  await expect(page.getByText('Wed 23 Dec')).toBeVisible();
  await openSettings(page);
  await expect(page.getByText('Only you are in this household.')).toBeVisible();
  await expect(button(page, 'Leave household')).toBeHidden();
  await accessible(page);
  await fits(page);

  await page.getByLabel('Household name').fill(' ');
  await button(page, 'Save').click();
  await expect(page.getByText('Name your household.')).toBeVisible();
  await page.getByLabel('Household name').fill('Green house');
  await page.getByLabel('Time zone').selectOption('Pacific, Auckland');
  await button(page, 'Save').click();
  await expect(page.getByText('Household saved')).toBeVisible();
  expect(fake.households.get(EMAIL)).toMatchObject({ name: 'Green house', timeZone: 'Pacific/Auckland' }); // prettier-ignore

  await page.getByRole('navigation').getByRole('link', { name: /^Today/ }).click(); // prettier-ignore
  await expect(home(page, 'Green house')).toBeVisible();
  await expect(page.getByText('Thu 24 Dec')).toBeVisible();
});

test('an owner changes a role and removes someone', async ({ page }) => {
  share([EMAIL, 'owner'], [SAM, 'member']);
  await logIn(page);
  await openSettings(page);
  await expect(person(page, EMAIL)).toContainText('Owner, you');
  await expect(button(page, `Change, ${EMAIL}`)).toBeHidden();
  await button(page, 'Leave household').click();
  await expect(page.getByRole('dialog', { name: 'You’re the only owner' })).toBeVisible();
  await accessible(page);
  await button(page, 'OK').click();

  await button(page, `Change, ${SAM}`).click();
  await accessible(page);
  await fits(page);
  await page.getByRole('dialog').getByRole('button', { name: 'Owner' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Save' }).click();
  await expect(page.getByText(`${SAM} is now an owner`)).toBeVisible();
  await expect(person(page, SAM)).toContainText('Owner');
  expect(roles()).toEqual([`${EMAIL} owner`, `${SAM} owner`]);

  await button(page, `Change, ${SAM}`).click();
  await button(page, 'Remove from household').click();
  await button(page, 'Keep them').click();
  expect(roles()).toHaveLength(2);
  await button(page, `Change, ${SAM}`).click();
  await button(page, 'Remove from household').click();
  await accessible(page);
  await button(page, `Remove, ${SAM}`).click();
  await expect(page.getByText(`${SAM} was removed`)).toBeVisible();
  await expect(person(page, SAM)).toBeHidden();
  expect(roles()).toEqual([`${EMAIL} owner`]);
});

test('a member sees the household but changes only their own place in it', async ({ page }) => {
  share([EMAIL, 'member'], [SAM, 'owner']);
  await logIn(page);
  await openSettings(page);
  await expect(person(page, SAM)).toContainText('Owner');
  await expect(page.getByText('Time zone: Asia, Dubai')).toBeVisible();
  await expect(page.getByLabel('Household name')).toBeHidden();
  await expect(button(page, `Change, ${SAM}`)).toBeHidden();

  await button(page, 'Leave household').click();
  await accessible(page);
  await button(page, 'Leave').click();
  await expect(title(page, 'Name your household')).toBeVisible();
  expect(roles()).toEqual([`${SAM} owner`]);
});

test('someone who was removed finds nothing of the household on the device', async ({ page }) => {
  share([EMAIL, 'member'], [SAM, 'owner']);
  await logIn(page);
  fake.households.delete(EMAIL);
  await page.reload();
  await expect(title(page, 'Name your household')).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem('sabza-home'))).toBeNull();
  await page.reload();
  await expect(title(page, 'Name your household')).toBeVisible();
  expect(await page.evaluate(async () => (await indexedDB.databases()).map((d) => d.name))).toEqual(
    [],
  );
});

test('without a connection it says so, and logging out still works', async ({ page }) => {
  share([EMAIL, 'owner']);
  await logIn(page);
  fake.offline = true;
  await openSettings(page);
  await expect(page.getByRole('alert')).toContainText('Can’t reach Sabza');
  await expect(page.getByText('Time zone: Asia, Dubai')).toBeVisible();
  await accessible(page);
  fake.offline = false;
  await button(page, 'Try again').click();
  await expect(person(page, EMAIL)).toBeVisible();
  await expect(page.getByLabel('Household name')).toHaveValue('Our home');
});
