import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

const WCAG_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await expect(page.getByTestId('streak-count')).toBeVisible();
});

test('shows the streak, the position and the relegation table', async ({ page }) => {
  await expect(page.getByTestId('streak-count')).toHaveText('5');
  await expect(page.getByText('2nd from bottom')).toBeVisible();
  const manDan = page.locator('tr[data-club="man-dan"]');
  await expect(manDan.locator('td').first()).toHaveText('11');
});

test('has no WCAG 2.2 A/AA violations', async ({ page }) => {
  const results = await new AxeBuilder({ page }).withTags(WCAG_TAGS).analyze();
  expect(results.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([]);
});

test('fits a phone screen without horizontal page scrolling', async ({ page }) => {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(0);
  // the points and change columns must be visible without scrolling the table
  const scroller = page.getByRole('region', { name: 'Standings table, scrollable' });
  const tableOverflow = await scroller.evaluate((el) => el.scrollWidth - el.clientWidth);
  expect(tableOverflow).toBeLessThanOrEqual(0);
});

test('replays the next matchday and updates the table at full time', async ({ page }, testInfo) => {
  const manDanPlayed = page.locator('tr[data-club="man-dan"] td').nth(1);
  await expect(manDanPlayed).toHaveText('9'); // matchday 7 was postponed
  await page.getByRole('button', { name: 'Replay matchday live' }).click();
  await expect(page.getByRole('heading', { name: /Matchday 11 · \d+'/ })).toBeVisible();
  await expect(page.getByRole('status')).toHaveText(/Full time on matchday 11/, { timeout: 20_000 });
  await expect(page.getByLabel('After matchday')).toHaveValue('11');
  await expect(manDanPlayed).toHaveText('10');
  const results = await new AxeBuilder({ page }).withTags(WCAG_TAGS).analyze();
  expect(results.violations).toEqual([]);
  if (testInfo.project.name === 'desktop-chromium' && process.env.SCREENSHOTS) {
    await page.screenshot({ path: 'docs/dashboard-after-replay.png', fullPage: true });
  }
});

test('is usable by keyboard: matchday picker and scrollable table', async ({ page }) => {
  const picker = page.getByLabel('After matchday');
  await picker.focus();
  await picker.selectOption('5');
  await expect(page.getByTestId('streak-count')).toHaveText('1');
  const scroller = page.getByRole('region', { name: 'Standings table, scrollable' });
  await page.keyboard.press('Tab');
  await expect(scroller).toBeFocused();
});

test('saves screenshots for the README', async ({ page }, testInfo) => {
  test.skip(!process.env.SCREENSHOTS, 'set SCREENSHOTS=1 to refresh docs/ screenshots');
  await page.screenshot({ path: `docs/dashboard-${testInfo.project.name.split('-')[0]}.png`, fullPage: true });
});
