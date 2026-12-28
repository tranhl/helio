/** Drills: the spider walk up the neck: picking it, a run of it kept in History, and the neck following the hand on a phone. */
import { test, expect, choose } from './fixtures.ts';
import type { Page } from '@playwright/test';

test("drills: Walk is In place to start with, or Up the neck, on Basic and Advanced; up the neck, the stage's line says so, the way back is as set, and it climbs a ladder of its own from fret 8 at most", async ({
  page,
}) => {
  await page.goto('/#drills');
  await expect(page.locator('#micBadge')).toHaveText('Listening');
  await choose(page.locator('#drillsNotes'), 'Eighths');
  const walk = page.locator('#drillsWalk');
  const upTheNeck = walk.getByRole('button', { name: 'Up the neck' });
  const where = page.locator('#drillsWhere');
  const reverse = page.locator('label.switch', { has: page.locator('#drillsReverse') });
  const fret = page.locator('#drillsFret');
  await expect(walk.locator('[aria-pressed="true"]'), 'in place, as the walk has always gone').toHaveText('In place');
  await expect(upTheNeck, 'what it does, in a sentence').toHaveAttribute('title', 'The hand moves a fret up the neck each time it crosses the strings, till the pinky is on the 12th fret');

  // Up the neck from fret 5: across five times, the hand a fret higher each time, to the pinky on 12.
  await upTheNeck.click();
  await expect(where).toHaveText('Spider walk 1 2 3 4 up the neck from fret 5');
  await expect(page.locator('#drillsMeter')).toHaveText('60 bpm eighths 120 notes');
  await expect(page.locator('#drillsNeck .neck-no'), 'every fret played and one either side').toHaveText(Array.from({ length: 10 }, (_, i) => String(4 + i)));
  // The map has each time across as its six groups, the index finger's fret under them; the line over the neck, where the hand is and where the walk turns to.
  await expect(page.locator('#drillsMap .map-fret')).toHaveText(['fret 5', 'fret 6', 'fret 7', 'fret 8', 'fret 9']);
  await expect(page.locator('#drillsMap .map-pass').first().locator('.map-mark')).toHaveCount(6);
  await expect(page.locator('#drillsPos')).toHaveText('Down, frets 5 to 8 Next turn: fret 6');
  await expect(page.locator('#drillsPattern [aria-pressed="true"]'), "still Basic's order").toHaveText('1 2 3 4');
  await expect(page.locator('#drillsPatternNote')).toHaveCount(0);

  // The way back as set: reversed, each group back backwards, as many notes.
  await reverse.click();
  await expect(where).toHaveText('Spider walk 1 2 3 4 reversed up the neck from fret 5');
  await expect(page.locator('#drillsMeter')).toHaveText('60 bpm eighths 120 notes');

  // A ladder of its own, not Today's, its tile saying where the hand goes.
  await page.locator('#drillsFaster').click();
  await expect(page.locator('#drillsLadders button[aria-pressed="true"]')).toHaveText('1 2 3 4 Reversed up the neck from fret 5 eighths 64 bpm');
  expect(Object.keys(await page.evaluate(() => JSON.parse(localStorage.getItem('helio:ladder:v1') ?? '{}'))), 'its key').toEqual(['spider:1234ru']);

  // Fret 8 at most, so the hand moves at least once. In place, 9 again; up the neck from 9, it starts on 8.
  for (let i = 0; i < 3; i++) await page.locator('#drillsFretUp').click();
  await expect(fret).toHaveValue('8');
  await expect(page.locator('#drillsMeter'), 'twice across').toHaveText('60 bpm eighths 48 notes');
  await expect(page.locator('#drillsFretUp')).toBeDisabled();
  await walk.getByRole('button', { name: 'In place' }).click();
  await page.locator('#drillsFretUp').click();
  await expect(fret).toHaveValue('9');
  await upTheNeck.click();
  await expect(fret).toHaveValue('8');
  await expect(where).toHaveText('Spider walk 1 2 3 4 reversed up the neck from fret 8');

  // Advanced: the same choice in the same place, Mirror beside Reverse; the diagonal up the neck, three groups each time across.
  await page.locator('#drillsMode').getByRole('button', { name: 'Advanced' }).click();
  await expect(walk.locator('[aria-pressed="true"]')).toHaveText('Up the neck');
  await expect(page.locator('#drillsMirror'), 'on one string, Mirror plays what Reverse does').toBeDisabled();
  await page.locator('#drillsShape').getByRole('button', { name: 'Diagonal' }).click();
  await expect(where).toHaveText('Spider walk 1 2 3 4 diagonal reversed up the neck from fret 8');
  await expect(page.locator('#drillsMeter')).toHaveText('60 bpm eighths 24 notes');
  await expect(page.locator('#drillsMirror')).toBeEnabled();

  // Back on Basic, a custom pattern; an order picked puts it on one string, still up the neck.
  await page.locator('#drillsMode').getByRole('button', { name: 'Basic' }).click();
  await expect(page.locator('#drillsPatternNote')).toHaveText('custom pattern');
  await expect(walk.locator('[aria-pressed="true"]')).toHaveText('Up the neck');
  await page.locator('#drillsPattern').getByRole('button', { name: '1 3 2 4' }).click();
  await expect(where).toHaveText('Spider walk 1 3 2 4 reversed up the neck from fret 8');
});

test('drills: a walk up the neck is played to the end and kept in History, named as the stage has it; it counts on the grid as a walk does', async ({ page }) => {
  await page.addInitScript(() => {
    if (!localStorage.getItem('helio:drills:v1'))
      localStorage.setItem('helio:drills:v1', JSON.stringify({ spider: { pattern: '1324u', fret: 8, notes: 'sixteenths', bpm: 160 }, ladder: false }));
  });
  await page.goto('/#drills');
  await expect(page.locator('#micBadge')).toHaveText('Listening');
  await expect(page.locator('#drillsWhere')).toHaveText('Spider walk 1 3 2 4 up the neck from fret 8');
  await expect(page.locator('#drillsMeter'), 'down with the hand on 8, back on 9').toHaveText('160 bpm sixteenths 48 notes');
  await page.keyboard.press('Space');
  await expect(page.locator('#drillsRuns')).toHaveText('1', { timeout: 15_000 });
  const row = page.locator('#drillsHistoryList').getByRole('row').nth(1);
  await expect(row.getByRole('cell').nth(1)).toHaveText('1 3 2 4 up the neck from fret 8');
  await expect(page.locator('#drillsHistoryList .drill-strip').first().locator('li'), 'a tick for each note').toHaveCount(48);
  await expect(page.locator('#drillsRunTab .run-tab-head'), 'nothing heard, This run a line a time across').toHaveText(['Down, frets 8 to 11 0 of 24', 'Back, frets 9 to 12 0 of 24']);
  await expect(page.locator('#drillsRunTab .run-note.missed')).toHaveCount(48);

  // A run stopped isn't kept, nor written: This run's tab goes as it starts.
  await page.keyboard.press('Space');
  await expect(page.locator('#drillsRunTab')).toHaveCount(0);
  await page.keyboard.press('Space');
  await expect(page.locator('#drillsTab .tab-note.sel'), 'the stage shows how it went').toHaveCount(1);
  await expect(page.locator('#drillsRunTab')).toHaveCount(0);
});

/**
 * Through a preview or a run under way, each frame: whether every note in view (the group being
 * played and the next, see inView) is on screen in the neck's view, right of the strings' names,
 * and how far the neck had scrolled at most. Sampled till `going` stops being true.
 */
const followed = (page: Page, going: string) =>
  page.evaluate(async (going) => {
    const wrap = document.querySelector('#drillsStage .neck-wrap')!;
    const names = document.querySelector('#drillsNeck .neck-corner')!.getBoundingClientRect().width;
    const out = new Set<string>();
    let [frames, scrolled] = [0, 0];
    while (document.querySelector(going)) {
      const view = wrap.getBoundingClientRect();
      for (const dot of document.querySelectorAll<HTMLElement>('#drillsNeck .walk-dot:not(.far)')) {
        const box = dot.getBoundingClientRect();
        if (box.left < view.left + names - 1 || box.right > view.right + 1) out.add(dot.title);
      }
      scrolled = Math.max(scrolled, wrap.scrollLeft);
      frames += 1;
      await new Promise(requestAnimationFrame);
    }
    return { out: [...out], frames, scrolled, sideways: document.documentElement.scrollWidth - innerWidth };
  }, going);

/**
 * Opens Drills on the diagonal, reversed, up the neck from fret 1: the whole neck in 108 notes. In History, the longest walk there is: on
 * one string from fret 1, 216 notes. With reduced motion asked for, so the neck is where it's going at once.
 */
async function openWholeNeck(page: Page, viewport: { width: number; height: number }) {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.addInitScript(() => {
    if (localStorage.getItem('helio:drills:v1')) return;
    localStorage.setItem('helio:drills:v1', JSON.stringify({ spider: { pattern: '1234.0123ru', fret: 1, notes: 'sixteenths', bpm: 160 }, ladder: false, advanced: true }));
    const offsets = Array.from({ length: 216 }, (_, i) => [0, 0.04, 0.08, null][i % 4]);
    const run = { kind: 'spider', pattern: '1234u', fret: 1, started: Date.now() - 60_000, seconds: 81, notes: 'eighths', bpm: 160, ladder: true, today: false, offsets, wrong: [6], extras: 0 };
    localStorage.setItem('helio:drill-runs:v1', JSON.stringify([run]));
  });
  await page.setViewportSize(viewport);
  await page.goto('/#drills');
  await expect(page.locator('#micBadge')).toHaveText('Listening');
  await expect(page.locator('#drillsWhere')).toHaveText('Spider walk 1 2 3 4 diagonal reversed up the neck from fret 1');
}

// Each of the two below watches every frame of ten seconds and more of real time, so they are two tests: a run of the tests is no shorter than its longest.
test('drills: a walk up the neck from fret 1 draws fret 0 to 13; on a phone the neck scrolls sideways inside the stage, never the page, and follows the hand through a preview; History draws a run of 216 notes in its width', async ({
  page,
}) => {
  await openWholeNeck(page, { width: 1440, height: 900 });
  await expect(page.locator('#drillsNeck .neck-no'), 'every fret played and one either side').toHaveText(Array.from({ length: 14 }, (_, i) => String(i)));
  const wrap = page.locator('#drillsStage .neck-wrap');
  expect(await wrap.evaluate((el) => el.scrollWidth - el.clientWidth), 'on a desktop, the whole neck in view').toBe(0);

  await page.setViewportSize({ width: 390, height: 844 });
  expect(await wrap.evaluate((el) => el.scrollWidth - el.clientWidth), 'on a phone, wider than its room').toBeGreaterThan(0);
  await expect(page.locator('#drillsNeck .neck-name').first(), "the strings' names").toBeInViewport();
  // The run in History: a tick for each note, inside the card.
  const strip = page.locator('#drillsHistoryList .drill-strip');
  await expect(strip.locator('li')).toHaveCount(216);
  const inside = await page.evaluate(() => {
    const card = document.querySelector('.drills-history')!.getBoundingClientRect();
    const ticks = [...document.querySelectorAll('#drillsHistoryList .drill-strip li')].map((tick) => tick.getBoundingClientRect());
    return ticks.every((tick) => tick.left >= card.left && tick.right <= card.right);
  });
  expect(inside, "History's ticks inside its card").toBe(true);

  // A preview: the group being played and the next stay in sight, the neck moving on with the hand up to fret 12.
  await page.locator('#drillsPreview').click();
  const preview = await followed(page, '#drillsPreview[aria-pressed="true"]');
  expect(preview.frames, 'sampled through the preview').toBeGreaterThan(30);
  expect(preview.out, 'notes in view out of sight').toEqual([]);
  expect(preview.scrolled, 'the neck moved on').toBeGreaterThan(100);
  expect(preview.sideways, "the page doesn't scroll sideways").toBe(0);
  await expect(page.locator('#drillsNeck .neck-name').first(), "the strings' names, still at the left").toBeInViewport();
});

test('drills: on a phone the neck follows the hand through a run up the neck, as through a preview', async ({ page }) => {
  await openWholeNeck(page, { width: 390, height: 844 });

  // A run, played to the end with nothing heard: the group being played and the next stay in sight, the neck moving on with the hand.
  await page.keyboard.press('Space');
  await expect(page.locator('#drillsStart')).toHaveText(/Stop/);
  const run = await followed(page, '#drillsStart.running');
  expect(run.frames, 'sampled through the run').toBeGreaterThan(30);
  expect(run.out, 'notes in view out of sight').toEqual([]);
  expect(run.scrolled, 'the neck moved on').toBeGreaterThan(100);
  expect(run.sideways, "the page doesn't scroll sideways").toBe(0);
});
