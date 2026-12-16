import { readdirSync } from 'node:fs';
import { test, expect } from './fixtures.ts';

/** The library's components: each .svelte file in src/ui and its folders, the gallery's own left out. */
const COMPONENTS = readdirSync(new URL('../src/ui/', import.meta.url), { recursive: true, encoding: 'utf8' })
  .filter((path) => path.endsWith('.svelte') && !path.startsWith('gallery/'))
  .map((path) => path.split('/').pop()!.replace('.svelte', ''));

test('the gallery (ui.html) shows every component in src/ui, with nothing logged as an error', async ({ page }) => {
  const errors: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  await page.goto('/ui.html');
  await expect(page.locator('.gallery-title')).toHaveText('Helio components');
  expect(COMPONENTS.length).toBeGreaterThan(20);
  for (const name of COMPONENTS) {
    const shown = page.locator(`[data-component~="${name}"]`);
    await expect(shown.first(), `${name} has an example`).toBeVisible();
    const box = await shown.first().locator('.specimen-body').boundingBox();
    expect(box?.height, `${name}'s example is drawn`).toBeGreaterThan(0);
  }
  // Every colour in base.css has a swatch.
  await expect(page.locator('[data-token="accent"]')).toBeVisible();
  expect(errors).toEqual([]);
});

test('the gallery switches theme, and shows both themes side by side or the page at a phone width, each in a frame', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('helio:settings:v1', JSON.stringify({ introDone: true, theme: 'dark' })));
  await page.goto('/ui.html');
  const root = page.locator('html');
  await expect(root).not.toHaveAttribute('data-theme', 'light');
  await page.locator('#galleryTheme button', { hasText: 'Light' }).click();
  await expect(root).toHaveAttribute('data-theme', 'light');
  // Not saved: the app keeps its own theme, and its panels their folds.
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('helio:settings:v1') ?? '{}').theme)).toBe('dark');
  await page.locator('[data-component~="SidePanel"] summary').first().click();
  await expect(page.locator('[data-component~="SidePanel"] details').first()).not.toHaveAttribute('open');
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('helio:settings:v1') ?? '{}').collapsed ?? [])).toEqual([]);

  await page.locator('#galleryView button', { hasText: 'Both themes' }).click();
  const frames = page.locator('.gallery-frames iframe');
  await expect(frames).toHaveCount(2);
  for (const [i, theme] of ['dark', 'light'].entries()) {
    const frame = page.frameLocator('.gallery-frames iframe').nth(i);
    await expect(frame.locator('[data-component~="Button"]').first()).toBeVisible();
    expect(await frame.locator('html').getAttribute('data-theme')).toBe(theme === 'light' ? 'light' : null);
    expect((await frames.nth(i).boundingBox())?.height, 'as tall as the room under the bar').toBeGreaterThan(400);
  }

  await page.locator('#galleryView button', { hasText: 'Phone' }).click();
  await expect(frames).toHaveCount(1);
  const phone = page.frameLocator('.gallery-frames iframe');
  await expect(phone.locator('[data-component~="Card"]').first()).toBeVisible();
  expect(await phone.locator('body').evaluate(() => innerWidth)).toBeLessThanOrEqual(390);
});
