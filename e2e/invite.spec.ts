// Inviting someone, and what they see when they open the link.
import { expect, test, type Page } from '@playwright/test';
import { FakeSupabase } from './support/fakeSupabase';
import { accessible, button, fits, home, openSettings, title } from './support/page';

const OWNER = 'aon@example.com';
const SAM = 'sam@example.com';
const PASSWORD = 'pothos-ivy-lily';
const TOKEN = 'ab'.repeat(32);
let fake: FakeSupabase;

test.beforeEach(async ({ page }) => {
  fake = await new FakeSupabase(page).start();
  fake.users.set(OWNER, { password: PASSWORD, confirmed: true });
  fake.households.set(OWNER, { id: 'home-1', name: 'Our home' });
  fake.members.set('home-1', [{ id: 'm-0', email: OWNER, role: 'owner' }]);
});
const invited = () => fake.invitations.set(TOKEN, { id: 'i-1', name: 'Sam', orgId: 'home-1' });
async function fillIn(page: Page, email: string, action: 'Log in' | 'Sign up') {
  await page.getByRole('textbox', { name: 'Email' }).fill(email);
  await page.getByLabel('Password', { exact: true }).fill(PASSWORD);
  await button(page, action).click();
}

test('an owner makes a link, copies it and cancels it', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.goto('/log-in');
  await fillIn(page, OWNER, 'Log in');
  await openSettings(page);
  await button(page, 'Invite someone').click();
  await button(page, 'Make a link').click();
  await expect(page.getByText('Say who it is for.')).toBeVisible();
  await page.getByLabel('Who is it for?').fill('Sam');
  await accessible(page);
  await button(page, 'Make a link').click();

  const sheet = page.getByRole('dialog', { name: 'Send this to Sam' });
  await expect(sheet).toBeVisible();
  const token = [...fake.invitations.keys()][0]!;
  await expect(sheet.getByText(`/join?i=${token}`)).toBeVisible();
  await button(page, 'Copy link').click();
  await expect(page.getByText('Link copied.')).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toContain(`/join?i=${token}`);
  await accessible(page);
  await fits(page);
  await button(page, 'Done').click();

  await expect(page.getByText('Not joined yet. Works until 31 December.')).toBeVisible();
  await accessible(page);
  await fits(page);
  await button(page, 'Cancel, invitation for Sam').click();
  await expect(page.getByText('The invitation for Sam was cancelled')).toBeVisible();
  await expect(page.getByText('Not joined yet')).toBeHidden();
  expect(fake.invitations.size).toBe(0);
});

test('a member isn’t offered invitations', async ({ page }) => {
  fake.members.set('home-1', [{ id: 'm-0', email: OWNER, role: 'member' }]);
  await page.goto('/log-in');
  await fillIn(page, OWNER, 'Log in');
  await openSettings(page);
  await expect(page.getByRole('listitem').filter({ hasText: OWNER })).toBeVisible();
  await expect(button(page, 'Invite someone')).toBeHidden();
});

test('someone new signs up from the link and joins, also in another browser', async ({ page }) => {
  invited();
  await page.goto(`/join?i=${TOKEN}`);
  await expect(title(page, 'Join Our home')).toBeVisible();
  await accessible(page);
  await fits(page);
  await page.getByRole('link', { name: 'Sign up' }).click();
  await fillIn(page, SAM, 'Sign up');
  await expect(title(page, 'Check your email')).toBeVisible();
  expect(fake.leadsTo).toContain(`/join?i=${TOKEN}`);

  // The email opens where nothing is remembered.
  await page.evaluate(() => localStorage.clear());
  fake.users.get(SAM)!.confirmed = true;
  await page.goto('about:blank');
  await page.goto(fake.leadsTo.replace(/^https?:\/\/[^/]+/, '') + fake.link(SAM, 'signup'));
  await expect(page.getByText(`You’re logged in as ${SAM}.`)).toBeVisible();
  await accessible(page);
  await button(page, 'Join').click();
  await expect(home(page, 'Our home')).toBeVisible();
  expect(fake.members.get('home-1')!.map((m) => m.role)).toEqual(['owner', 'member']);
  expect(await page.evaluate(() => localStorage.getItem('sabza-invitation'))).toBeNull();
});

test('someone with an account logs in and is taken back to the invitation', async ({ page }) => {
  invited();
  fake.users.set(SAM, { password: PASSWORD, confirmed: true });
  await page.goto(`/join?i=${TOKEN}`);
  await page.getByRole('link', { name: 'Log in' }).click();
  await fillIn(page, SAM, 'Log in');
  await expect(title(page, 'Join Our home')).toBeVisible();
  await button(page, 'Not now').click();
  await expect(title(page, 'Name your household')).toBeVisible();
  await page.reload();
  await expect(title(page, 'Name your household')).toBeVisible();
});

test('someone with their own plants keeps them', async ({ page }) => {
  invited();
  fake.users.set(SAM, { password: PASSWORD, confirmed: true });
  fake.households.set(SAM, { id: 'home-2', name: 'Sam’s home' });
  await page.goto(`/join?i=${TOKEN}`);
  await page.getByRole('link', { name: 'Log in' }).click();
  await fillIn(page, SAM, 'Log in');
  await button(page, 'Join').click();
  await expect(page.getByRole('alert')).toContainText('already in a household');
  await accessible(page);
  expect(fake.households.get(SAM)!.id).toBe('home-2');
});

test('a link that has ended or has no connection says so', async ({ page }) => {
  for (const link of [`/join?i=${TOKEN}`, '/join?i=nonsense', '/join']) {
    await page.goto(link);
    await expect(title(page, 'This invitation has ended')).toBeVisible();
  }
  await accessible(page);
  await page.getByRole('link', { name: 'Go to Sabza' }).click();
  await expect(title(page, 'Know which plants need you today')).toBeVisible();

  invited();
  fake.offline = true;
  await page.goto(`/join?i=${TOKEN}`);
  await expect(page.getByRole('alert')).toContainText('Can’t reach Sabza');
  fake.offline = false;
  await button(page, 'Try again').click();
  await expect(title(page, 'Join Our home')).toBeVisible();
});
