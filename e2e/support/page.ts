import AxeBuilder from '@axe-core/playwright';
import { expect, type Page } from '@playwright/test';

export const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
export const title = (page: Page, name: string) => page.getByRole('heading', { level: 1, name });
/** The household's name, on Today. */
export const home = (page: Page, name: string) => page.getByRole('heading', { level: 2, name });

/** Settings, from Today. */
export async function openSettings(page: Page) {
  await page.getByRole('main').getByRole('link', { name: 'Settings' }).click();
  await expect(title(page, 'Settings')).toBeVisible();
}

/** Until sheets, pages and messages have finished moving: half-faded text has too little contrast. */
export const settled = (page: Page) =>
  page.waitForFunction(() =>
    document.getAnimations().every((a) => a.effect?.getTiming().iterations === Infinity),
  );
export async function accessible(page: Page) {
  await settled(page);
  const { violations } = await new AxeBuilder({ page }).analyze();
  const bad = violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
  expect(bad, JSON.stringify(bad, null, 2)).toEqual([]);
}
export async function fits(page: Page) {
  const extra = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  expect(extra).toBeLessThanOrEqual(0);
}

/** Below this width the app uses its phone screens. */
export const onPhone = (page: Page) => page.viewportSize()!.width < 860;
/** Today's title while soil checks are due. */
export const toCheck = (page: Page, plants: number) => {
  const words = `${plants} plant${plants === 1 ? '' : 's'}`;
  return title(page, onPhone(page) ? `${words} to check` : `Check the soil of ${words} today`);
};
/** A plant's photo on the phone's Today screen. */
export const tile = (page: Page, name: string) =>
  page.getByRole('main').getByRole('button', { name });
/** Logs a soil check from Today: photo then bar on phones, the row's button on desktop. */
export async function check(page: Page, name: string, how: 'Watered' | 'Still wet' = 'Watered') {
  if (!onPhone(page)) return button(page, `${how}, ${name}`).click();
  await tile(page, name).click();
  await button(page, how === 'Watered' ? 'Watered 1' : 'Still wet, 1 plant').click();
}
/** Opens a part of the plant's page. On desktop they are all on screen. */
export async function part(page: Page, name: 'Jobs' | 'Schedule' | 'Log' | 'Light' | 'Details') {
  if (onPhone(page))
    await page.getByRole('group', { name: 'Show' }).getByRole('button', { name }).click();
}
