/**
 * Accounts against a real, local Supabase with real emails (Mailpit). Run by CI.
 * Locally: `supabase start`, then see "Real login" in docs/TEST_PLAN.md.
 */
import { expect, test, type Page } from '@playwright/test';
import { randomUUID } from 'node:crypto';
import { openSettings, part } from '../e2e/support/page';

const MAIL = process.env.MAILPIT_URL ?? 'http://127.0.0.1:54324';
const title = (page: Page, name: string) => page.getByRole('heading', { level: 1, name });
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
/** The household's name, on Today. */
const home = (page: Page, name: string) => page.getByRole('heading', { level: 2, name });
const email$ = (page: Page) => page.getByRole('textbox', { name: 'Email' });

/** The link in the newest email to this address, once there are at least `count`. */
async function linkFor(email: string, count = 1): Promise<string> {
  let link = '';
  await expect
    .poll(
      async () => {
        const found = await fetch(`${MAIL}/api/v1/search?query=${encodeURIComponent(`to:${email}`)}`); // prettier-ignore
        const { messages } = (await found.json()) as { messages: { ID: string }[] };
        if (messages.length < count) return false;
        const mail = await fetch(`${MAIL}/api/v1/message/${messages[0]!.ID}`);
        const { HTML } = (await mail.json()) as { HTML: string };
        link = /href="([^"]+\/verify[^"]+)"/.exec(HTML)?.[1]?.replace(/&amp;/g, '&') ?? '';
        return link !== '';
      },
      { timeout: 20_000 },
    )
    .toBe(true);
  return link;
}

test('sign up, confirm by email, reset the password and log in', async ({ page, browser }) => {
  test.setTimeout(120_000);
  const email = `${randomUUID()}@test.local`;
  const first = 'pothos-ivy-lily-21';
  const second = 'monstera-fern-moss-34';

  await page.goto('/sign-up');
  await email$(page).fill(email);
  await page.getByLabel('Password', { exact: true }).fill(first);
  await button(page, 'Sign up').click();
  await expect(title(page, 'Check your email')).toBeVisible();

  // Not before the email is confirmed.
  await page.goto('/log-in');
  await email$(page).fill(email);
  await page.getByLabel('Password', { exact: true }).fill(first);
  await button(page, 'Log in').click();
  await expect(page.getByRole('alert')).toContainText('Confirm your email first');

  // Phones often open email links in another browser.
  const link = await linkFor(email);
  const other = await (await browser.newContext()).newPage();
  await other.goto(link);
  await expect(title(other, 'Name your household')).toBeVisible();
  await other.getByLabel('Household name').fill('Real home');
  await button(other, 'Continue').click();
  await expect(home(other, 'Real home')).toBeVisible();
  await other.reload();
  await expect(home(other, 'Real home')).toBeVisible();

  // A plant and its photo, saved for the other browser to find.
  await other.getByRole('navigation').getByRole('link', { name: 'Plants' }).click();
  await button(other, 'Add plant').click();
  await other.getByLabel('Name', { exact: true }).fill('Real ivy');
  await button(other, 'Save').click();
  await expect(title(other, 'Real ivy')).toBeVisible();
  await part(other, 'Details');
  const uploaded = other.waitForResponse(
    (r) => r.url().includes('/object/plant-photos/') && r.request().method() === 'POST',
  );
  const chooser = other.waitForEvent('filechooser');
  await button(other, 'Add photo').click();
  await (await chooser).setFiles('assets/icon.png');
  expect((await uploaded).status()).toBe(200);

  // The same link doesn't work twice.
  await page.goto('about:blank');
  await page.goto(link);
  await expect(page.getByRole('alert')).toContainText('expired or was already used');

  await page.goto('/forgot-password');
  await email$(page).fill(email);
  await button(page, 'Send the link').click();
  await expect(title(page, 'Check your email')).toBeVisible();
  await page.goto(await linkFor(email, 2));
  await expect(title(page, 'Choose a new password')).toBeVisible();
  await page.getByLabel('New password', { exact: true }).fill(second);
  await button(page, 'Save and continue').click();
  await expect(home(page, 'Real home')).toBeVisible();
  await page.getByRole('navigation').getByRole('link', { name: 'Plants' }).click();
  await expect(title(page, 'Plants')).toBeVisible(); // Today lists the plant too
  await page.getByRole('link', { name: /Real ivy/ }).click();
  await expect(page.getByRole('img', { name: 'Real ivy' })).toBeVisible({ timeout: 20_000 });
  await page.getByRole('navigation').getByRole('link', { name: 'Today' }).click();
  await openSettings(page);
  await expect(page.getByRole('listitem')).toContainText(`${email}Owner, you`); // the real list of members
  await page.getByLabel('Household name').fill('Renamed home');
  await button(page, 'Save').click();
  await expect(page.getByText('Household saved')).toBeVisible();
  await button(page, 'Log out').click();
  await expect(title(page, 'Know which plants need you today')).toBeVisible();

  for (const [password, works] of [
    [first, false],
    [second, true],
  ] as const) {
    // prettier-ignore
    await page.goto('/log-in');
    await email$(page).fill(email);
    await page.getByLabel('Password', { exact: true }).fill(password);
    await button(page, 'Log in').click();
    if (works) await expect(home(page, 'Renamed home')).toBeVisible();
    else await expect(page.getByRole('alert')).toContainText('don’t match');
  }
});
