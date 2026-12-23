import { expect, test } from '@playwright/test';
import { accessible } from './support/page';

test('home loads and has no serious accessibility issues', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await accessible(page);
});

test('unknown paths show the not-found screen', async ({ page }) => {
  await page.goto('/does-not-exist');
  await expect(page.getByRole('heading', { name: /doesn’t exist/ })).toBeVisible();
});
