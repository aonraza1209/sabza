import { expect, test, type Page } from '@playwright/test';
import { FakeSupabase } from './support/fakeSupabase';
import { accessible, button, fits, home, openSettings, title } from './support/page';

const EMAIL = 'aon@example.com';
const PASSWORD = 'pothos-ivy-lily';
let fake: FakeSupabase;

test.beforeEach(async ({ page }) => {
  fake = await new FakeSupabase(page).start();
});

async function openLink(page: Page, path: string) {
  await page.goto('about:blank'); // a link from an email opens the app fresh
  await page.goto(path);
}
function member() {
  fake.users.set(EMAIL, { password: PASSWORD, confirmed: true });
  fake.households.set(EMAIL, { id: 'home-1', name: 'Our home' });
}
async function logIn(page: Page, password = PASSWORD) {
  await page.goto('/log-in');
  await page.getByRole('textbox', { name: 'Email' }).fill(EMAIL);
  await page.getByLabel('Password', { exact: true }).fill(password);
  await button(page, 'Log in').click();
}

test('sign up, confirm the email and create a household', async ({ page }) => {
  await page.goto('/');
  await expect(title(page, 'Know which plants need you today')).toBeVisible();
  await accessible(page);
  await page.getByRole('link', { name: 'Sign up' }).click();
  await expect(title(page, 'Sign up')).toBeVisible();

  await page.getByRole('textbox', { name: 'Email' }).fill('not an email');
  await page.getByLabel('Password', { exact: true }).fill('short');
  await button(page, 'Sign up').click();
  await expect(page.getByText('Enter an email address')).toBeVisible();
  await expect(page.getByText('Use at least 10 characters.')).toBeVisible();
  await accessible(page);
  expect(fake.emails).toEqual([]);

  await page.getByRole('textbox', { name: 'Email' }).fill(`  ${EMAIL.toUpperCase()} `);
  await page.getByLabel('Password', { exact: true }).fill(PASSWORD);
  await page.getByLabel('Password', { exact: true }).press('Enter');
  await expect(title(page, 'Check your email')).toBeVisible();
  await expect(page.getByText(EMAIL)).toBeVisible();
  await button(page, 'Send it again').click();
  await expect(page.getByText('Sent.')).toBeVisible();
  expect(fake.emails).toEqual([
    { to: EMAIL, kind: 'signup' },
    { to: EMAIL, kind: 'signup' },
  ]);

  fake.users.get(EMAIL)!.confirmed = true;
  await openLink(page, `/${fake.link(EMAIL, 'signup')}`);
  await expect(title(page, 'Name your household')).toBeVisible();
  expect(page.url()).not.toContain('access_token');
  await accessible(page);
  await page.getByLabel('Household name').fill('Our home');
  await button(page, 'Continue').click();
  await expect(home(page, 'Our home')).toBeVisible();
  await accessible(page);
});

test('log in, stay logged in, log out', async ({ page }) => {
  member();
  await logIn(page, 'wrong-password');
  await expect(page.getByRole('alert')).toContainText('don’t match');
  await accessible(page);
  await logIn(page);
  await expect(home(page, 'Our home')).toBeVisible();
  await page.reload();
  await expect(home(page, 'Our home')).toBeVisible();

  await openSettings(page);
  await expect(page.getByText(`You’re logged in as ${EMAIL}.`)).toBeVisible();
  await button(page, 'Log out').click();
  await expect(title(page, 'Know which plants need you today')).toBeVisible();
  await page.goto('/');
  await expect(title(page, 'Know which plants need you today')).toBeVisible();
  expect(await page.evaluate(() => Object.keys(localStorage))).toEqual([]);
});

test('an unconfirmed account can ask for the link again', async ({ page }) => {
  fake.users.set(EMAIL, { password: PASSWORD, confirmed: false });
  await logIn(page);
  await expect(page.getByRole('alert')).toContainText('Confirm your email first');
  await button(page, 'Send the link again').click();
  await expect(title(page, 'Check your email')).toBeVisible();
  expect(fake.emails).toEqual([{ to: EMAIL, kind: 'signup' }]);
});

test('reset a forgotten password', async ({ page }) => {
  member();
  await page.goto('/log-in');
  await page.getByRole('link', { name: 'Forgot your password?' }).click();
  await expect(title(page, 'Reset your password')).toBeVisible();
  await page.getByRole('textbox', { name: 'Email' }).fill(EMAIL);
  await button(page, 'Send the link').click();
  await expect(page.getByText('sent a link to choose a new password')).toBeVisible();

  await openLink(page, `/new-password${fake.link(EMAIL, 'recovery')}`);
  await expect(title(page, 'Choose a new password')).toBeVisible();
  await accessible(page);
  await page.getByLabel('New password', { exact: true }).fill('monstera-fern-moss');
  await button(page, 'Save and continue').click();
  await expect(home(page, 'Our home')).toBeVisible();
  expect(fake.users.get(EMAIL)!.password).toBe('monstera-fern-moss');
});

test('an expired link says what to do', async ({ page }) => {
  await page.goto('/#error=access_denied&error_code=otp_expired&error_description=x');
  await expect(page.getByRole('alert')).toContainText('expired or was already used');
});

test('opens without a connection once logged in', async ({ page }) => {
  member();
  await logIn(page);
  await expect(home(page, 'Our home')).toBeVisible();
  // An hour later, so the login needs renewing, which it can't.
  await page.evaluate(() => {
    const key = Object.keys(localStorage).find((k) => k.endsWith('-auth-token'))!;
    const saved = JSON.parse(localStorage.getItem(key)!);
    localStorage.setItem(key, JSON.stringify({ ...saved, expires_at: 1 }));
  });
  fake.offline = true;
  await page.reload();
  await expect(home(page, 'Our home')).toBeVisible();
});

test('a login ended elsewhere closes the app here', async ({ page }) => {
  member();
  await logIn(page);
  await expect(home(page, 'Our home')).toBeVisible();
  await page.evaluate(() => {
    const key = Object.keys(localStorage).find((k) => k.endsWith('-auth-token'))!;
    const saved = JSON.parse(localStorage.getItem(key)!);
    localStorage.setItem(key, JSON.stringify({ ...saved, expires_at: 1, refresh_token: 'old' }));
  });
  await page.reload();
  await expect(title(page, 'Know which plants need you today')).toBeVisible();
});

test('no connection while logging in is explained', async ({ page }) => {
  member();
  fake.offline = true;
  await logIn(page);
  await expect(page.getByRole('alert')).toContainText('Check your connection');
});

test('a leaked password is refused, for a new account and a reset', async ({ page }) => {
  member();
  fake.leaked.add('password1234');
  await page.goto('/sign-up');
  await page.getByRole('textbox', { name: 'Email' }).fill('new@example.com');
  await page.getByLabel('Password', { exact: true }).fill('password1234');
  await button(page, 'Sign up').click();
  await expect(page.getByRole('alert')).toContainText('appeared in a data leak');
  expect(fake.users.has('new@example.com')).toBe(false);

  await openLink(page, `/new-password${fake.link(EMAIL, 'recovery')}`);
  await page.getByLabel('New password', { exact: true }).fill('password1234');
  await button(page, 'Save and continue').click();
  await expect(page.getByRole('alert')).toContainText('appeared in a data leak');
  expect(fake.users.get(EMAIL)!.password).toBe(PASSWORD);
  // Only the start of the password's hash is sent.
  expect(fake.leakChecks).toEqual(['E6B6A', 'E6B6A']);
});

test('someone asked to prove they are human can still log in', async ({ page }) => {
  member();
  fake.robots = 'ask';
  await logIn(page);
  await expect(page.getByRole('alert')).toContainText('Tick the box');
  await accessible(page);
  await button(page, 'I am human').click();
  await button(page, 'Log in').click();
  await expect(home(page, 'Our home')).toBeVisible();
});

test('a blocked robot check says what to do', async ({ page }) => {
  member();
  fake.robots = 'blocked';
  await logIn(page);
  await expect(page.getByRole('alert')).toContainText('Reload the page and try again');
});

test('every account screen fits, and signed-out people can’t skip the login', async ({ page }) => {
  for (const path of ['/welcome', '/log-in', '/sign-up', '/check-email', '/forgot-password']) {
    await page.goto(path);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await fits(page);
  }
  for (const path of ['/', '/household', '/new-password']) {
    await page.goto(path);
    await expect(title(page, 'Know which plants need you today')).toBeVisible();
  }
});
