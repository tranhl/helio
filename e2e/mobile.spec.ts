import type { Locator, Page } from '@playwright/test';
import { test, expect } from './fixtures.ts';

// Phones and a tablet, upright and on their side, with a touch screen: the styles for a
// fingertip (pointer: coarse, hover: none) are the ones checked.
const SCREENS = [
  { name: 'a small phone', width: 320, height: 568 },
  { name: 'a phone', width: 390, height: 844 },
  { name: 'a tablet', width: 768, height: 1024 },
  { name: 'a phone on its side', width: 844, height: 390 },
];

// Each view by its address, and what's on show once it's there. Chords is the page with none.
const VIEWS = [
  { name: 'Chords', hash: '#', shown: '#trainerView' },
  { name: 'Today', hash: '#today', shown: '#todayView' },
  { name: 'Drills', hash: '#drills', shown: '#drillsView' },
  { name: 'Rhythm', hash: '#rhythm', shown: '#rhythmView' },
  { name: 'Learn, the barre chords path', hash: '#learn', shown: '#learnView a[aria-current=page]:has-text("Barre chords")' },
  { name: 'Learn, the major scale path', hash: '#learn/major-scale', shown: '#learnView a[aria-current=page]:has-text("The major scale")' },
  { name: 'a lesson', hash: '#learn/two-shapes', shown: '#lessonCrumb' },
  { name: 'Tuner', hash: '#tuner', shown: '#tunerView' },
];

/**
 * Runs for Drills' History card, as wide as its rows get: a date for When, the longest walk's name
 * with each of its marks, or the longest scale's, its notes in sixteenths, and every remark.
 */
const DRILL_RUNS = Array.from({ length: 8 }, (_, i) => ({
  started: Date.now() - (i + 3) * 86_400_000,
  seconds: 13,
  ...(i % 4 === 3 ? { kind: 'scale', box: 5, pattern: 'straight', key: 'F♯' } : { pattern: '2413.0102rm', fret: 7 }),
  notes: 'sixteenths',
  bpm: 100 + i,
  ladder: i % 2 === 0,
  today: i % 4 !== 3, // a scale is never Today's in Drills
  offsets: Array.from({ length: 52 }, (_, n) => (n % 9 === 0 ? null : (n % 7) / 100 - 0.03)),
  wrong: [3, 20],
  extras: 0,
}));

/** How far the page scrolls sideways, in px. */
const sideways = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

/** Where an element is on screen, in px. */
const box = (locator: Locator) =>
  locator.evaluate((el) => {
    const { left, right, width, height } = el.getBoundingClientRect();
    return { left, right, width, height };
  });

/** Expects an element wholly on a screen `width` wide. */
async function expectOnScreen(locator: Locator, width: number, what: string) {
  const { left, right } = await box(locator);
  expect(left, `${what} starts on screen`).toBeGreaterThanOrEqual(0);
  expect(right, `${what} ends on screen`).toBeLessThanOrEqual(width);
}

/** Expects each element a fingertip, 44 px, each way. */
async function fingertip(locator: Locator, what: string) {
  for (const one of await locator.all()) {
    const { width, height } = await box(one);
    expect(width, `${what} is a fingertip wide`).toBeGreaterThanOrEqual(44);
    expect(height, `${what} is a fingertip tall`).toBeGreaterThanOrEqual(44);
  }
}

// Each dropdown but Drills' Order (see its own test below), by where it is.
const DROPDOWNS = [
  { hash: '#drills', id: 'drillsNotes', what: 'notes to a click' },
  { hash: '#drills', id: 'drillsKey', what: "the scale's key" },
  { hash: '#drills', id: 'drillsScalePattern', what: "the scale's pattern" },
  { hash: '#rhythm', id: 'rhythmProgression', what: 'the progression' },
  { hash: '#rhythm', id: 'rhythmPattern', what: 'the strumming' },
  { hash: '#rhythm', id: 'barChord1', what: "a bar's chord" },
  { hash: '#tuner', id: 'tunerDevice', what: "the tuner's input" },
  { hash: '#', id: 'micDevice', what: "Settings' input", settings: true },
];

for (const screen of SCREENS) {
  test.describe(`on ${screen.name} (${screen.width} x ${screen.height})`, () => {
    test.use({ viewport: { width: screen.width, height: screen.height }, hasTouch: true, isMobile: true });

    test('every view fits the width, and the top bar and Settings are on screen and a fingertip wide', async ({ page }) => {
      await page.addInitScript((runs) => localStorage.setItem('helio:drill-runs:v1', JSON.stringify(runs)), DRILL_RUNS);
      for (const view of VIEWS) {
        await page.goto(`/${view.hash}`);
        await expect(page.locator(view.shown)).toBeVisible();
        if (view.hash === '#drills') await expect(page.locator('#drillsHistoryList tbody'), 'History with its runs').toHaveCount(DRILL_RUNS.length);
        await expect.poll(() => sideways(page), `${view.name} doesn't scroll sideways`).toBe(0);
      }

      for (const { id, what } of [
        { id: '#viewBtn', what: 'the view menu' },
        { id: '#tunerBtn', what: 'the tuner button' },
        { id: '#settingsBtn', what: 'the Settings button' },
      ]) {
        const button = page.locator(id);
        await expectOnScreen(button, screen.width, what);
        const { width, height } = await box(button);
        expect(width, `${what} is a fingertip wide`).toBeGreaterThanOrEqual(44);
        expect(height, `${what} is a fingertip tall`).toBeGreaterThanOrEqual(44);
      }

      await page.locator('#viewBtn').tap();
      await expect(page.locator('#viewMenu')).toBeVisible();
      await expectOnScreen(page.locator('#viewMenu'), screen.width, 'the open view menu');
      await page.locator('#viewBtn').tap();
      await expect(page.locator('#viewMenu')).toBeHidden();

      await page.locator('#settingsBtn').tap();
      const dialog = page.locator('#settingsDialog');
      await expect(dialog).toBeVisible();
      await expectOnScreen(dialog, screen.width, 'Settings');
      const body = dialog.locator('.modal-body');
      expect(await body.evaluate((el) => el.scrollWidth - el.clientWidth), "Settings' content doesn't scroll sideways").toBe(0);
      // The last control brought into view, as a keyboard or a screen reader brings it: only the
      // content scrolls, so the title and the Close button stay where they were.
      await page.locator('#replayIntro').evaluate((el) => el.scrollIntoView({ block: 'center' }));
      await expect(page.locator('#settingsClose'), 'Close is still on screen at the end of Settings').toBeInViewport({ ratio: 1 });
      await page.locator('#settingsClose').tap();
      await expect(dialog).toBeHidden();
    });

    test("Drills' panels and pattern editor fit the width; their squares, buttons and list rows are a fingertip each", async ({ page }) => {
      await page.addInitScript(() => {
        if (!localStorage.getItem('helio:drills:v1'))
          localStorage.setItem('helio:drills:v1', JSON.stringify({ pattern: '2413.0101r', fret: 5, notes: 'quarters', ladder: true, bpm: 60, advanced: true, orders: ['2413'] }));
      });
      await page.goto('/#drills');
      await expect(page.locator('#drillsPatternPanel')).toBeVisible();
      await expect.poll(() => sideways(page), "the editor doesn't scroll sideways").toBe(0);
      await fingertip(page.locator('#drillsView .drills-ladder label.switch'), "the tempo ladder's switch");
      await fingertip(page.locator('#drillsLadderInfo'), "the tempo ladder's explainer");
      await fingertip(page.locator('#drillsMode button'), 'Basic or Advanced');
      await fingertip(page.locator('#drillsPreview'), 'Preview');
      await fingertip(page.locator('#drillsShape button'), 'a shape');
      await fingertip(page.locator('#drillsShapeNeck button'), "a square on the editor's neck");
      await fingertip(page.locator('#drillsOrder'), 'the order');
      await expect(page.locator('#drillsBack label.switch')).toHaveCount(2);
      await fingertip(page.locator('#drillsBack label.switch'), 'Reverse or Mirror');
      await fingertip(page.locator('#drillsWalk button'), 'in place or up the neck');
      await page.locator('#drillsWalk').getByRole('button', { name: 'Up the neck' }).tap();
      await expect(page.locator('#drillsWhere')).toHaveText('Spider walk 2 4 1 3 two strings reversed up the neck from fret 5');
      await expect.poll(() => sideways(page), "up the neck, the panel and the stage don't scroll sideways").toBe(0);
      await page.locator('#drillsWalk').getByRole('button', { name: 'In place' }).tap();
      await fingertip(page.locator('#drillsFretDown, #drillsFretUp'), 'a fret lower or higher');
      await fingertip(page.locator('#drillsBox button'), 'a box');
      await fingertip(page.locator('#drillsBoxLesson a'), "the link to the box's lesson");
      await fingertip(page.locator('#drillsView details > summary'), "a panel's head, to fold it");
      await page.locator('#drillsOrder').tap();
      const list = page.locator('#drillsOrderList');
      await expect(list).toBeVisible();
      await expectOnScreen(list, screen.width, 'the open list of orders');
      await fingertip(list.locator('button'), 'a row of the list, or its X');
      await page.locator('#drillsOrder').tap();
      await expect(list).toBeHidden();

      // Preview, tapped with the stage scrolled off the top, brings back what it's watched on: the neck and the tab under it, on a phone on its side the tab alone.
      const preview = page.locator('#drillsPreview');
      const onItsSide = screen.width > screen.height && screen.height <= 500;
      await expect(page.locator('#drillsNeck'), 'the neck, but not on a phone on its side').toBeVisible({ visible: !onItsSide });
      await preview.evaluate((el) => el.scrollIntoView({ block: 'start', behavior: 'instant' }));
      await expect(page.locator('#drillsTab')).not.toBeInViewport({ ratio: 1 });
      await preview.tap();
      await expect(preview).toHaveText('Stop');
      if (!onItsSide) await expect(page.locator('#drillsNeck'), 'the neck, whole, for the preview').toBeInViewport({ ratio: 1 });
      await expect(page.locator('#drillsTab'), 'the tab, whole, for the preview').toBeInViewport({ ratio: 1 });
      await expect.poll(() => sideways(page), "the tab, moving, doesn't scroll the page sideways").toBe(0);
      await preview.tap();
      await expect(preview).toHaveText('Preview');
    });

    test("Chords' cards come one under the other, the chords to pick from between the run's options and the score", async ({ page }) => {
      await page.goto('/');
      const cards = {
        'the stage': '#stage',
        "the run's options": '#trainerView [aria-label="Run settings"]',
        'the Chords card': '#trainerView details[data-panel="chords"]',
        'the Barre chords card': '#trainerView details[data-panel="barre"]',
        'the score': '#score',
        'History': '#trainerView .runs-card',
      };
      const names = Object.keys(cards);
      const boxes = await page.evaluate((selectors) => selectors.map((selector) => document.querySelector(selector)!.getBoundingClientRect().toJSON() as DOMRect), Object.values(cards));
      for (let i = 1; i < boxes.length; i++) {
        expect(boxes[i].top, `${names[i]} under ${names[i - 1]}`).toBeGreaterThan(boxes[i - 1].bottom);
        expect(Math.abs(boxes[i].left - boxes[0].left), `${names[i]} in the one column`).toBeLessThan(1);
      }
    });

    test("Drills' cards come one under the other, its panels between the run's settings and the ladder; the Legend stays at the stage's top right, and a panel folded stays folded", async ({ page }) => {
      await page.goto('/#drills');
      const cards = {
        'the stage': '#drillsStage',
        "the run's settings": '#drillsView [aria-label="Run settings"]',
        'the Spider walk panel': '#drillsView details[data-panel="spider"]',
        'the Scale panel': '#drillsView details[data-panel="scale"]',
        'the tempo ladder': '#drillsView .drills-ladder',
        'This run': '#drillsView .drills-score',
        'History': '#drillsView .drills-history',
      };
      const names = Object.keys(cards);
      const boxes = await page.evaluate((selectors) => selectors.map((selector) => document.querySelector(selector)!.getBoundingClientRect().toJSON() as DOMRect), Object.values(cards));
      for (let i = 1; i < boxes.length; i++) {
        expect(boxes[i].top, `${names[i]} under ${names[i - 1]}`).toBeGreaterThan(boxes[i - 1].bottom);
        expect(Math.abs(boxes[i].left - boxes[0].left), `${names[i]} in the one column`).toBeLessThan(1);
      }

      // The rungs: stacked on a phone held upright, the one above on top; on their side where there's room, the one below at the left.
      const rungs = await page.locator('#drillsRungs .rung').evaluateAll((all) => all.map((rung) => rung.getBoundingClientRect().toJSON() as DOMRect));
      if (screen.width < 600) for (let i = 1; i < rungs.length; i++) expect(rungs[i].top, 'stacked, the one above on top').toBeGreaterThanOrEqual(rungs[i - 1].bottom - 1);
      else expect(rungs[2].right, 'on their side, the one below at the left').toBeLessThanOrEqual(rungs[0].left + 1);

      // The Legend at the top right of the stage's line. On a phone on its side the stage is laid
      // out round the neck, the Legend over its right end, beside Start (see drills/stage/stage-sizes.css).
      if (!(screen.width > screen.height && screen.height <= 500)) {
        const legend = await page.evaluate(() => {
          const [button, top] = [document.getElementById('drillsLegend')!.getBoundingClientRect(), document.querySelector('#drillsView .drills-top')!.getBoundingClientRect()];
          return { right: top.right - button.right, top: button.top - top.top };
        });
        expect(Math.abs(legend.right), 'the Legend at the right').toBeLessThan(1);
        expect(Math.abs(legend.top), 'the Legend at the top').toBeLessThan(1);
      }

      // Folded, a panel is its head alone, which still says what it plays; it stays so.
      const spider = page.locator('#drillsView details[data-panel="spider"]');
      await spider.locator('summary').tap();
      await expect(spider).not.toHaveAttribute('open');
      await expect(page.locator('#drillsMode')).toBeHidden();
      await expect(page.locator('#drillsSpiderState')).toHaveText('On the stage');
      // The fold is saved when the browser says the panel was toggled, a moment after it shuts: a reload before that would lose it.
      await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('helio:settings:v1') ?? '{}').collapsed), 'the fold saved').toContain('spider');
      await page.reload();
      await expect(page.locator('#drillsWhere')).toHaveText(/^Spider walk /);
      await expect(spider, 'still folded after a reload').not.toHaveAttribute('open');
      await expect(page.locator('#drillsView details[data-panel="scale"]'), 'the other as it was').toHaveAttribute('open', '');
    });

    test('every other dropdown and the rows of its open list are a fingertip each way, and the list is on screen', async ({ page }) => {
      for (const { hash, id, what, settings } of DROPDOWNS) {
        await page.goto(`/${hash}`);
        await expect(page.locator('#micBadge')).toHaveText('Listening');
        if (settings) await page.locator('#settingsBtn').tap();
        const dropdown = page.locator(`#${id}`);
        const list = page.locator(`#${id}List`);
        await fingertip(dropdown, what);
        await dropdown.tap();
        await expect(list).toBeVisible();
        await expectOnScreen(list, screen.width, `the open list of ${what}`);
        await expect(list.locator('[aria-pressed="true"]'), `the open list of ${what} marks the one picked`).toBeInViewport({ ratio: 1 });
        await fingertip(list.locator('button'), `a row of the list of ${what}`);
        await expect.poll(() => sideways(page), `the open list of ${what} doesn't scroll the page sideways`).toBe(0);
        await dropdown.tap();
        await expect(list).toBeHidden();
      }
    });
  });
}

/** Expects each of `things` wholly on screen, none of it cut off or scrolled away. */
async function expectAllOnScreen(things: Record<string, Locator>) {
  for (const [what, locator] of Object.entries(things)) await expect(locator, `${what} is on screen`).toBeInViewport({ ratio: 1 });
}

// A guitarist props the phone up and plays. On a short screen, once Start is tapped, what they
// play from is all on screen from the count-in on: what to play, how far the run has got, and
// Stop. The test doesn't scroll: Start brings the stage into view. The tuner has no Start, so
// it's scrolled to.
const SHORT = [
  { name: 'a phone on its side', width: 844, height: 390, all: true },
  { name: 'a small phone on its side', width: 667, height: 375, all: true },
  { name: 'a small phone', width: 320, height: 568, all: false }, // Chords and Drills
];

for (const screen of SHORT) {
  test.describe(`on ${screen.name} (${screen.width} x ${screen.height})`, () => {
    test.use({ viewport: { width: screen.width, height: screen.height }, hasTouch: true, isMobile: true });

    test('a run under way, its stage all on screen: Chords, Rhythm, Drills and the tuner', async ({ page }) => {
      const stop = page.getByRole('button', { name: 'Stop' });

      await page.goto('/');
      await expect(page.locator('#micBadge')).toHaveText('Listening');
      await page.locator('#startBtn').tap();
      const chord = page.locator('#stage .slide[data-pos=current]');
      await expectAllOnScreen({
        'the chord': chord.locator('.chord-name'),
        'its chart': chord.locator('.chord-chart'),
        'the bar running down': page.locator('#stage .progress'),
        Stop: stop,
      });

      if (screen.all) {
        await page.goto('/#rhythm');
        await page.locator('#rhythmStart').tap();
        await expectAllOnScreen({
          'the chord': page.locator('#rhythmName'),
          'its chart': page.locator('#rhythmDiagram'),
          'the strums': page.locator('#rhythmLane'),
          'where the run is': page.locator('#rhythmWhere'),
          'the bar along the foot': page.locator('#rhythmStage .progress'),
          Stop: stop,
        });
      }

      // What the walk is played from: the neck, the tab under it and the map under that; on a phone on its side, the tab and the map alone.
      const walk = (): Record<string, Locator> => ({
        ...(screen.height > screen.width && { 'the neck': page.locator('#drillsNeck') }),
        'the tab': page.locator('#drillsTab'),
        'the map': page.locator('#drillsMap'),
      });
      await page.goto('/#drills');
      await page.locator('#drillsStart').tap();
      await expectAllOnScreen({
        ...walk(),
        'where the walk is': page.locator('#drillsWhere'),
        'the bar along the foot': page.locator('#drillsStage .progress'),
        Stop: stop,
      });

      // A pattern of its own across strings, set under Advanced (its name, over the neck before Start, the longest there is): the same.
      await stop.tap();
      await page.evaluate(() =>
        localStorage.setItem('helio:drills:v1', JSON.stringify({ pattern: '2413.0102rm', fret: 7, notes: 'sixteenths', ladder: true, bpm: 60, advanced: true, orders: [] })),
      );
      await page.reload();
      await expect(page.locator('#micBadge')).toHaveText('Listening');
      await expect(page.locator('#drillsWhere')).toHaveText('Spider walk 2 4 1 3 custom shape reversed mirrored from fret 7');
      await page.locator('#drillsStart').tap();
      await expectAllOnScreen({
        ...walk(),
        'where the walk is': page.locator('#drillsWhere'),
        'the bar along the foot': page.locator('#drillsStage .progress'),
        Stop: stop,
      });

      // A scale's stage, the walk's: the same.
      await stop.tap();
      await page.evaluate(() => localStorage.setItem('helio:drills:v1', JSON.stringify({ playing: 'scale', scale: { box: 1, pattern: 'threes', key: 'B♭', notes: 'eighths', bpm: 60 } })));
      await page.reload();
      await expect(page.locator('#micBadge')).toHaveText('Listening');
      await expect(page.locator('#drillsWhere')).toHaveText('Scale B♭ major box 1 in threes');
      await page.locator('#drillsStart').tap();
      await expectAllOnScreen({
        ...walk(),
        'where the scale is': page.locator('#drillsWhere'),
        'the bar along the foot': page.locator('#drillsStage .progress'),
        Stop: stop,
      });

      if (screen.all) {
        await page.goto('/#tuner');
        await page.locator('#tuner').evaluate((tuner) => tuner.scrollIntoView());
        await expectAllOnScreen({
          'the note': page.locator('#tunerName'),
          'the needle': page.locator('#tunerNeedle'),
          'what to do': page.locator('#tunerReadout'),
          'the strings': page.locator('#tunerStrings'),
        });
      }
    });
  });
}

test.describe('on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test("a tap shows a title's text, which no hover can, and the next touch puts it away", async ({ page }) => {
    await page.goto('/#today');
    await page.locator('#activityStreak').tap();
    await expect(page.locator('#tapTip')).toHaveText("Days you practised, in a row. A day off between two doesn't break it.");
    await expectOnScreen(page.locator('#tapTip'), 390, 'the tip');
    await page.locator('#todayPlanTitle').tap();
    await expect(page.locator('#tapTip')).toBeHidden();

    // So does a day on the activity grid, whose tip a mouse opens by hovering.
    await page.locator('#activityGrid .cell.today').tap();
    await expect(page.locator('#activityTip')).toContainText(' on ');
    await page.locator('#todayPlanTitle').tap();
    await expect(page.locator('#activityTip')).toBeHidden();
  });
});

test('with a mouse, a title is left to the browser', async ({ page }) => {
  await page.goto('/#today');
  await page.locator('#activityStreak').click();
  await expect(page.locator('#tapTip')).toBeHidden();
});
