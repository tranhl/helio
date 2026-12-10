import type { Locator, Page } from '@playwright/test';
import { test, expect } from './fixtures.ts';

// Each theme's background (--bg in base.css), as index.html and base.css give it, and as the body's computes.
const DARK = { hex: '#0b0b0a', rgb: 'rgb(11, 11, 10)' };
const LIGHT = { hex: '#f2efe6', rgb: 'rgb(242, 239, 230)' };

/** What the page shows of its theme: the attribute on <html>, the body's background, the colour scheme, and the browser bar's colour. */
const shown = (page: Page) =>
  page.evaluate(() => ({
    attribute: document.documentElement.dataset.theme,
    background: getComputedStyle(document.body).backgroundColor,
    scheme: getComputedStyle(document.documentElement).colorScheme,
    bar: document.querySelector('meta[name="theme-color"]')?.getAttribute('content'),
  }));

const DARK_PAGE = { background: DARK.rgb, scheme: 'dark', bar: DARK.hex };
const LIGHT_PAGE = { attribute: 'light', background: LIGHT.rgb, scheme: 'light', bar: LIGHT.hex };

/** Expects the page dark: no light attribute, whatever else <html> says. */
async function expectDark(page: Page) {
  const theme = await shown(page);
  expect(theme.attribute, 'not light').not.toBe('light');
  expect(theme).toMatchObject(DARK_PAGE);
}

test.describe('on a device that prefers light', () => {
  test.use({ colorScheme: 'light' });

  test('the app opens dark', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('#themeBtn')).toBeVisible();
    expect(await page.evaluate(() => matchMedia('(prefers-color-scheme: light)').matches), 'the device prefers light').toBe(true);
    await expectDark(page);
  });
});

test('the theme button switches to light and back, named for what a press does', async ({ page }) => {
  await page.goto('/');
  const button = page.locator('#themeBtn');
  await expect(button).toHaveAccessibleName('Switch to light theme');
  await expect(button).toHaveAttribute('title', 'Switch to light theme');
  await expect(button).not.toHaveAttribute('aria-pressed');
  await expect(button.locator('.icon-sun')).toBeVisible();

  await button.click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  expect(await shown(page)).toEqual(LIGHT_PAGE);
  await expect(button).toHaveAccessibleName('Switch to dark theme');
  await expect(button).toHaveAttribute('title', 'Switch to dark theme');
  await expect(button.locator('.icon-moon')).toBeVisible();

  await button.click();
  await expect(button).toHaveAccessibleName('Switch to light theme');
  await expectDark(page);
});

test('the theme picked is kept, and a saved light theme is on before the app starts', async ({ page }) => {
  await page.goto('/');
  await page.locator('#themeBtn').click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await page.reload();
  await expect(page.locator('#themeBtn')).toHaveAccessibleName('Switch to dark theme');
  expect(await shown(page)).toEqual(LIGHT_PAGE);

  // With the app's own script kept from loading, index.html alone has made the page light: no dark flash first.
  // The dev server's stylesheets come with that script, so only the attribute and the bar are there to check.
  await page.route(/\/src\/main\.ts(\?|$)/, (route) => route.abort()); // the dev server may add ?t= to it
  await page.reload();
  await expect(page.locator('#themeBtn'), "the app didn't start").toHaveCount(0);
  const theme = await shown(page);
  expect(theme.attribute).toBe('light');
  expect(theme.bar).toBe(LIGHT.hex);
});

/** How far the page scrolls sideways, in px. */
const sideways = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

/** Where an element is on screen, in px. */
const box = (locator: Locator) =>
  locator.evaluate((el) => {
    const { left, right, width, height } = el.getBoundingClientRect();
    return { left, right, width, height };
  });

test.describe('on a small phone (320 x 568)', () => {
  test.use({ viewport: { width: 320, height: 568 }, hasTouch: true, isMobile: true });

  test('the theme button is a fingertip each way, and the bar fits beside it, in Chords and in a lesson', async ({ page }) => {
    for (const view of [
      { name: 'Chords', hash: '#', shown: '#trainerView' },
      { name: 'a lesson', hash: '#learn/two-shapes', shown: '#lessonCrumb' },
    ]) {
      await page.goto(`/${view.hash}`);
      await expect(page.locator(view.shown)).toBeVisible();
      await expect.poll(() => sideways(page), `${view.name} doesn't scroll sideways`).toBe(0);

      for (const { id, what } of [
        { id: '#viewBtn', what: 'the view menu' },
        { id: '#themeBtn', what: 'the theme button' },
        { id: '#tunerBtn', what: 'the tuner button' },
        { id: '#settingsBtn', what: 'the Settings button' },
      ]) {
        const { left, right } = await box(page.locator(id));
        expect(left, `${view.name}: ${what} starts on screen`).toBeGreaterThanOrEqual(0);
        expect(right, `${view.name}: ${what} ends on screen`).toBeLessThanOrEqual(320);
      }
      const { width, height } = await box(page.locator('#themeBtn'));
      expect(width, 'the theme button is a fingertip wide').toBeGreaterThanOrEqual(44);
      expect(height, 'the theme button is a fingertip tall').toBeGreaterThanOrEqual(44);

      // The logo stands alone: the name is all there or not shown, never cut.
      await expect(page.locator('.brand .logo')).toBeVisible();
      const name = await page.locator('.brand span').evaluate((el) => ({ shown: el.getBoundingClientRect().width, whole: el.scrollWidth }));
      expect(name.shown <= 1 || name.shown >= name.whole, `${view.name}: the name isn't cut (${name.shown} of ${name.whole} px shown)`).toBe(true);
    }

    await page.locator('#themeBtn').tap();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
    await expect.poll(() => sideways(page), "light, the lesson doesn't scroll sideways").toBe(0);
  });
});

test('keyboard focus on the theme button shows the focus ring', async ({ page }) => {
  await page.goto('/');
  await page.locator('#viewBtn').focus();
  await page.keyboard.press('Tab');
  const button = page.locator('#themeBtn');
  await expect(button).toBeFocused();
  await expect(button).toHaveCSS('outline-style', 'solid');
  await expect(button).toHaveCSS('outline-width', '3px');
});
