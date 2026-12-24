import { expect, test } from '@playwright/test';

test('serves the production build', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Man Dan FC Crisis Tracker');
});
