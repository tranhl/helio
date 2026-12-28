import { test, expect } from './fixtures.ts';
import './trainer.spec.types.ts';
import type { Page } from '@playwright/test';

/** The chord's frets with its highest sounding string moved up a fret: a wrong note on top. */
const topStringOff = (frets: number[]) => {
  const top = frets.findLastIndex((f) => f >= 0);
  return frets.map((f, s) => (s === top ? f + 1 : f));
};

test('the app loads with the microphone on', async ({ page }) => {
  await page.goto('/');
  await expect(page).toHaveTitle('Helio');
  await expect(page.locator('#micBadge')).toHaveText('Listening');
  await expect(page.locator('#startBtn')).toContainText('Start');
});

test('without a microphone, Start says to try again from Settings, drawn with its gear', async ({ page }) => {
  await page.addInitScript(() => {
    navigator.mediaDevices.getUserMedia = () => Promise.reject(new DOMException('Permission denied', 'NotAllowedError'));
  });
  await page.goto('/');
  await page.locator('#startBtn').click();
  const status = page.locator('#status');
  await expect(status).toHaveText('No microphone. Try again from Settings.');
  await expect(status.locator('svg.icon-gear')).toBeVisible();
});

test('practice: a wrong note is called out, and the chord waits until it is played right', async ({ page, app }) => {
  // Chords where the top string a fret up is a stray note, not another chord (as D's would be
  // Dsus4, and Am's Fmaj7).
  await page.addInitScript(() => localStorage.setItem('helio:settings:v1', JSON.stringify({ pool: ['C', 'A', 'E'] })));
  await app.open('practice');
  await app.start();
  const chord = await app.waitForChord();

  await app.strum(topStringOff(chord.frets), { strumMs: 35 });
  const shown = new Set<string>();
  let checked = false; // the check icon was drawn
  for (let i = 0; i < 30; i++) {
    shown.add((await app.live().textContent()) ?? '');
    checked ||= (await app.live().locator('svg.icon-check').count()) > 0;
    await page.waitForTimeout(50);
  }
  const what = `${chord.name} with its top string a fret up showed: ${[...shown].join(' / ')}`;
  expect([...shown].some((text) => /Almost: .*stray .* ringing/.test(text)), what).toBe(true);
  expect([...shown].some((text) => text.includes('Sounds right')), what).toBe(false);
  expect(checked, `${what}, never with the check`).toBe(false);
  expect((await app.chord())?.id, 'still on the same chord').toBe(chord.id);

  await app.strum(chord.frets, { seed: 9 });
  await expect.poll(async () => (await app.chord())?.id, { timeout: 5_000 }).not.toBe(chord.id);
});

test('practice: a string left out is called out', async ({ page, app }) => {
  await app.open('practice');
  await app.start();
  const chord = await app.waitForChord();
  // The bass string can always be checked: no lower string makes its note as a harmonic.
  const bass = chord.frets.findIndex((f) => f >= 0);
  await app.strum(chord.frets, { muted: [bass] });
  await expect(app.live()).toContainText(/Almost: the .* string isn't sounding/, { timeout: 5_000 });
  await page.waitForTimeout(1_000);
  expect((await app.chord())?.id, 'still on the same chord').toBe(chord.id);
});

test('challenge: chords played in time are scored right, with change times', async ({ page, app }) => {
  await app.open('challenge');
  await app.start();
  for (let i = 0; i < 3; i++) {
    const chord = await app.waitForChord();
    await app.strum(chord.frets, { seed: 20 + i });
    await expect.poll(async () => (await app.chord())?.id, { timeout: 3_000 }).not.toBe(chord.id);
  }
  await app.start(); // stop
  const results = page.locator('#stage div.results');
  await expect(results).toContainText('3 of 3 right');
  await expect(results).toContainText('average change');
  await expect(results).not.toContainText('misses count');
});

test('challenge: chords that time out count as the whole limit in the average', async ({ page, app }) => {
  await app.open('challenge');
  for (let i = 0; i < 4; i++) await page.locator('#timeDown').click(); // 3 s → 1 s
  await expect(page.locator('#timeValue')).toHaveValue('1.0');
  await app.start();
  await app.waitForChord();
  // Two chords run out of time, each 1.65 s after it's shown (its second and the grace after it): 4.1 s from the first, between the second's end at 3.3 and the third's at 4.95.
  await page.waitForTimeout(3_700);
  await app.start(); // stop
  const results = page.locator('#stage div.results');
  await expect(results).toContainText('0 of 2 right');
  await expect(results).toContainText('1.0 s');
  await expect(results).toContainText('misses count as 1.0 s');
});

test('Space starts and stops a run, but not while Settings is open', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('#micBadge')).toHaveText('Listening');
  const start = page.locator('#startBtn');

  await page.keyboard.press('Space');
  await expect(start).toContainText('Stop');
  await page.keyboard.press('Space');
  await expect(start).toContainText('Start');

  await page.locator('#settingsBtn').click();
  await expect(page.locator('#settingsDialog')).toBeVisible();
  await expect(page.locator('#settingsDialog h3')).toHaveText(['Microphone', 'Sound cues', 'Timing', 'Screen', 'Chord detection', 'Buzz detection']);
  await expect(page.locator('#detectSection #chromaBars'), 'what the mic hears, while it listens').toBeVisible();
  // Buzz detection is always on with a clean tone; there is nothing to switch.
  await expect(page.locator('#buzzControls')).toBeVisible();
  await expect(page.locator('#buzzOff')).toBeHidden();
  await page.keyboard.press('Space');
  await expect(start).toContainText('Start');
  await page.keyboard.press('Escape');
  await expect(page.locator('#settingsDialog')).toBeHidden();
});

test('Settings is in two columns on a wide screen, with every section showing, and in one on a narrower screen', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('#micBadge')).toHaveText('Listening');
  await page.locator('#settingsBtn').click();
  await expect(page.locator('#settingsDialog')).toBeVisible();
  /** Where the two halves are, how far Settings scrolls, and the first heading of each half. */
  const laidOut = () =>
    page.locator('#settingsDialog').evaluate((dialog) => {
      const body = dialog.querySelector('.modal-body')!;
      const [left, right] = [...body.querySelectorAll('.modal-col')].map((col) => col.getBoundingClientRect());
      const middle = (id: string) => {
        const box = dialog.querySelector(id)!.getBoundingClientRect();
        return (box.top + box.bottom) / 2;
      };
      const box = dialog.getBoundingClientRect();
      return {
        left,
        right,
        scrolls: body.scrollHeight - body.clientHeight,
        sideways: body.scrollWidth - body.clientWidth,
        headings: Math.abs(middle('#micHeading') - middle('#detectHeading')),
        inside: [...dialog.querySelectorAll('*')].every((part) => part.getBoundingClientRect().width === 0 || (part.getBoundingClientRect().left >= box.left - 0.5 && part.getBoundingClientRect().right <= box.right + 0.5)),
      };
    });

  // The tests' own screen, 1280 by 720, is wide and short: a small laptop's.
  const wide = await laidOut();
  expect(wide.right.left, 'the second half beside the first').toBeGreaterThan(wide.left.right);
  expect(Math.abs(wide.right.top - wide.left.top), 'and level with it').toBeLessThan(1);
  expect(wide.headings, 'px between the first headings').toBeLessThan(1);
  expect(wide.scrolls, 'every section shows').toBe(0);
  expect(wide.sideways).toBe(0);
  expect(wide.inside, 'nothing runs out of Settings').toBe(true);
  await expect(page.locator('#replayIntro')).toBeInViewport();

  await page.setViewportSize({ width: 1440, height: 900 });
  expect((await laidOut()).scrolls, 'on a taller screen too').toBe(0);

  await page.setViewportSize({ width: 1000, height: 800 });
  const narrow = await laidOut();
  expect(narrow.right.top, 'the second half under the first').toBeGreaterThanOrEqual(narrow.left.bottom);
  expect(Math.abs(narrow.right.left - narrow.left.left)).toBeLessThan(1);
  expect(narrow.sideways).toBe(0);
  expect(narrow.inside).toBe(true);
});

test("Settings' input opens its list over Settings, whole; Escape closes the list, and only the next one Settings", async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('#micBadge')).toHaveText('Listening');
  await page.locator('#settingsBtn').click();
  const dialog = page.locator('#settingsDialog');
  const input = page.locator('#micDevice');
  const list = page.locator('#micDeviceList');
  await expect(input).toHaveAccessibleName('Input Fake microphone');
  await input.click();
  await expect(list).toBeVisible();
  await expect(list.locator('[aria-pressed="true"]')).toHaveText('Fake microphone');
  await expect(list).toBeInViewport({ ratio: 1 });
  const corners = await list.evaluate((el) => {
    const { left, top, right, bottom } = el.getBoundingClientRect();
    return [[left + 2, top + 2], [right - 2, top + 2], [left + 2, bottom - 2], [right - 2, bottom - 2]].map(([x, y]) => el.contains(document.elementFromPoint(x, y)));
  });
  expect(corners, 'nothing of Settings is drawn over the list, or cuts it off').toEqual([true, true, true, true]);

  await page.keyboard.press('Escape');
  await expect(list).toBeHidden();
  await expect(dialog, 'the first Escape closes only the list').toBeVisible();
  await expect(input).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
});

test('T opens the tuner from any view and closes it back, but not while Settings is open', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('#micBadge')).toHaveText('Listening');
  const tunerBtn = page.locator('#tunerBtn');

  await page.keyboard.press('Space');
  await page.keyboard.press('t');
  await expect(page.locator('#tunerView')).toBeVisible();
  await expect(tunerBtn).toHaveAttribute('aria-pressed', 'true');
  await expect(page).toHaveURL(/#tuner$/);
  await page.keyboard.press('t');
  await expect(page.locator('#tunerView')).toBeHidden();
  await expect(page.locator('#startBtn'), 'the run stopped when the tuner opened').toContainText('Start');

  // From a lesson, and back to it.
  await page.goto('/#learn/scale-basics');
  await expect(page.locator('#lessonCrumb'), 'the lesson is on screen before T is pressed').toContainText('The major scale');
  await page.keyboard.press('T');
  await expect(page.locator('#tunerView')).toBeVisible();
  await page.keyboard.press('T');
  await expect(page).toHaveURL(/#learn\/scale-basics$/);

  await page.locator('#settingsBtn').click();
  await expect(page.locator('#settingsDialog')).toBeVisible();
  await page.keyboard.press('t');
  await expect(tunerBtn).toHaveAttribute('aria-pressed', 'false');
});

test('history saved under the old app name carries over', async ({ page }) => {
  const run = {
    started: Date.now() - 60_000,
    seconds: 30,
    mode: 'challenge',
    limit: 3,
    order: 'random',
    hard: false,
    planned: 2,
    complete: true,
    chords: ['C', 'G'],
    results: ['correct', 'correct'],
    times: [1.2, 1.4],
  };
  await page.addInitScript((saved) => {
    if (!sessionStorage.getItem('seeded')) {
      localStorage.setItem('chord-dojo:runs:v1', JSON.stringify([saved]));
      sessionStorage.setItem('seeded', '1');
    }
  }, run);
  await page.goto('/');
  await expect(page.locator('#historyBody')).toBeVisible();
  const keys = await page.evaluate(() => Object.keys(localStorage).sort());
  expect(keys).toContain('helio:runs:v1');
  expect(keys).not.toContain('chord-dojo:runs:v1');
});

test('past runs are rows of a table under its headings, at any width, and a run with no remark has no blank row', async ({ page }) => {
  const run = { started: Date.now() - 60_000, seconds: 30, mode: 'challenge', limit: 2.5, order: 'sequential', hard: true, planned: 2, complete: true };
  const played = { chords: ['C', 'G'], results: ['correct', 'correct'], times: [1.2, 1.4] };
  const runs = [{ ...run, ...played, started: run.started - 60_000, hard: false }, { ...run, ...played }];
  await page.addInitScript((saved) => localStorage.setItem('helio:runs:v1', JSON.stringify(saved)), runs);
  await page.goto('/');
  const table = page.getByRole('table', { name: 'Recent runs' });
  for (const width of [1280, 375]) {
    await page.setViewportSize({ width, height: 800 });
    await expect(table.getByRole('columnheader'), `the headings, ${width} px wide`).toHaveText(['When', 'Chords', 'Mode', 'Per change', 'Accuracy']);
    const rows = table.getByRole('row');
    await expect(rows, "the headings, the two runs, and the older run's remark").toHaveCount(4);
    await expect(rows.nth(1).getByRole('cell')).toHaveText([/\d{1,2}:\d{2}/, '2 chords in order', 'Challenge 2.5 s', '1.3 s per change', '100%']);
    await expect(rows.nth(3)).toHaveText('no buzz check');
  }
});

test('a run counts down 3 seconds before the first chord, the seconds left on the Start button and the bar along the stage draining', async ({ page, app }) => {
  await app.open('challenge');
  await app.start();
  await expect(page.locator('#stage')).toHaveClass(/counting/);
  const count = page.locator('#startBtn .countdown-count');
  await expect(count).toHaveText('3');
  await expect(count).toHaveText('2');
  const drain = await page.locator('#progress').evaluate((el) => new DOMMatrix(getComputedStyle(el).transform).a);
  expect(drain, 'the bar part drained').toBeLessThan(0.7);
  expect(drain).toBeGreaterThan(0);
  await expect(page.locator('#stage')).not.toHaveClass(/counting/, { timeout: 5_000 });
  expect(await app.chord(), 'the first chord is up').not.toBeNull();
});

test('challenges are shuffled or in the order picked, chosen beside the mode', async ({ page, app }) => {
  await page.addInitScript(() => localStorage.setItem('helio:settings:v1', JSON.stringify({ pool: ['G', 'C', 'Em'] })));
  await app.open('challenge');
  const chords = page.locator('#stage .ready-chords li');
  await expect(page.locator('#orderSeg [aria-pressed="true"]')).toHaveText('Shuffle');
  await expect(chords).toHaveText(['C', 'G', 'Em']);

  await page.locator('#orderSeg button', { hasText: 'In order' }).click();
  await expect(chords, 'listed in the order they come up').toHaveText(['G', 'C', 'Em']);

  await page.locator('#modeSeg button', { hasText: 'Practice' }).click();
  await expect(page.locator('#orderField'), 'Practice picks by how slow each chord is').toBeHidden();
});

test('the side panels fold away to their heads, and stay folded after a reload', async ({ page, app }) => {
  await app.open();
  const chords = page.locator('details[data-panel="chords"]');
  await chords.locator('summary').click();
  await expect(page.locator('#chordGroups')).toBeHidden();
  await expect(page.locator('#poolCount'), 'the count stays in sight').toHaveText('8 selected');
  await expect(page.locator('#barreShapes'), 'the other panel stays open').toBeVisible();
  // The fold is saved as the browser reports it (a toggle event, a moment after the click).
  const saved = () => page.evaluate(() => JSON.parse(localStorage.getItem('helio:settings:v1') ?? '{}').collapsed);
  await expect.poll(saved).toEqual(['chords']);

  await page.reload();
  await expect(page.locator('#chordGroups')).toBeHidden();
  await chords.locator('summary').click();
  await expect(page.locator('#chordGroups')).toBeVisible();
});

/** A screen wake lock that keeps a tally, from each page load. It refuses the first `refused` requests. */
const fakeWakeLock = (page: Page, refused = 0) =>
  page.addInitScript((refused) => {
    window.wakeLocks = { asked: 0, held: 0 };
    const request = async () => {
      if (window.wakeLocks.asked++ < refused) throw new DOMException('Wake Lock permission request denied', 'NotAllowedError');
      window.wakeLocks.held++;
      const lock = {
        released: false,
        type: 'screen' as const,
        async release() {
          if (lock.released) return;
          lock.released = true;
          window.wakeLocks.held--;
        },
      };
      return lock as WakeLockSentinel;
    };
    Object.defineProperty(navigator, 'wakeLock', { value: { request } });
  }, refused);

test('the screen is kept awake from the start; turned off in Settings, it is let go, and stays off after a reload', async ({ page }) => {
  await fakeWakeLock(page);
  const tally = () => page.evaluate(() => window.wakeLocks);
  await page.goto('/');
  await expect.poll(tally, 'asked for as the app loads').toEqual({ asked: 1, held: 1 });

  await page.locator('#settingsBtn').click();
  const keepAwake = page.getByRole('switch', { name: 'Keep awake' });
  await expect(keepAwake).toBeChecked();
  await page.locator('#settingsDialog label.switch').click();
  await expect(keepAwake).not.toBeChecked();
  await expect.poll(tally, 'let go').toEqual({ asked: 1, held: 0 });

  await page.reload();
  await expect(page.locator('#micBadge')).toHaveText('Listening');
  await page.locator('#settingsBtn').click();
  await expect(keepAwake).not.toBeChecked();
  expect(await tally(), 'never asked for').toEqual({ asked: 0, held: 0 });
});

test('a screen lock the browser refuses is asked for again at the next key or click, and then kept', async ({ page }) => {
  await fakeWakeLock(page, 1);
  const tally = () => page.evaluate(() => window.wakeLocks);
  await page.goto('/');
  await expect.poll(tally, 'refused as the app loads').toEqual({ asked: 1, held: 0 });

  await page.keyboard.press('Shift');
  await expect.poll(tally, 'asked for again').toEqual({ asked: 2, held: 1 });
  await page.keyboard.press('Shift');
  await page.mouse.click(1, 1);
  await page.waitForTimeout(100);
  expect(await tally(), 'held: not asked for again').toEqual({ asked: 2, held: 1 });
});
