import { readFile } from 'node:fs/promises';
import type { Page } from '@playwright/test';
import type { Settings } from '../src/settings/settings.types.ts';
import type { Slot } from '../src/rhythm/rhythm.types.ts';
import { test, expect, choose } from './fixtures.ts';

/**
 * Synthesizes every strum of the run the saved settings plan, with `shapes[bar]` the frets
 * for each bar. Done before the run starts: on a slow machine synthesizing all of them
 * takes longer than the count-in.
 */
async function prepareRun(page: Page, shapes: number[][]) {
  await page.evaluate(async (frets) => {
    const { planRun, currentPattern, currentProgression } = await import('/src/rhythm/rhythm.ts');
    const settings: Settings = JSON.parse(localStorage.getItem('helio:settings:v1') ?? '{}');
    const plan = planRun({
      progression: currentProgression(settings),
      pattern: currentPattern(settings),
      bpm: settings.bpm,
      repeats: settings.repeats,
    });
    // Each strum rings until the next one (or the bar's end), then is damped.
    const ids: number[] = [];
    for (const [i, strum] of plan.strums.entries()) {
      const next = plan.strums[i + 1];
      const until = (next && next.bar === strum.bar ? next.at : plan.bars[strum.bar].end) - strum.at;
      ids.push(await window.fakeMic.prepare(frets[strum.bar], { until, seed: 40 + i }));
    }
    window.preparedRun = { plan, ids };
  }, shapes);
}

/** Plays the prepared run into the fake microphone, every strum on time. */
async function playRun(page: Page) {
  await expect(page.locator('#rhythmStage')).toHaveAttribute('data-downbeat', /\d/);
  await page.evaluate(() => {
    const { plan, ids } = window.preparedRun;
    const downbeat = Number(document.getElementById('rhythmStage')?.dataset.downbeat);
    const now = performance.now();
    plan.strums.forEach((strum, i) => window.fakeMic.play(ids[i], (downbeat - now) / 1000 + strum.at));
  });
}

/** Opens the Rhythm tab with the microphone on, once the audio clock runs steadily. */
async function openRhythm(page: Page) {
  await page.goto('/#rhythm');
  await expect(page.locator('#viewBtn')).toHaveText('Rhythm');
  await expect(page.locator('#micBadge')).toHaveText('Listening');
  // An audio clock that has only just started runs in fits, which would throw the test's
  // own timing (not the app's) off.
  await page.waitForTimeout(1_000);
}

const seed = (settings: Partial<Settings>) =>
  localStorage.setItem('helio:settings:v1', JSON.stringify({ volume: 0, ...settings }));

test('rhythm: a progression strummed in time scores every strum and every bar, and is kept in History', async ({ page }) => {
  await page.addInitScript(seed, { progression: 'pop', pattern: 'quarters', bpm: 120, repeats: 1 });
  await openRhythm(page);
  const shapes = await page.evaluate(async () => {
    const { chordOf } = await import('/src/common/chords/chords.ts');
    return ['G', 'D', 'Em', 'C'].map((id) => chordOf(id).frets);
  });
  await prepareRun(page, shapes);
  await page.locator('#rhythmStart').click();
  await playRun(page);

  const results = page.locator('#rhythmResults');
  await expect(results).toBeVisible({ timeout: 15_000 });
  await expect(results).toContainText('Run complete');
  await expect(results).toContainText('16 of 16 heard');
  await expect(results).toContainText('4/4');
  await expect(results.locator('.bar-results .dot.missed')).toHaveCount(0);
  console.info(`rhythm e2e: ${await results.locator('.results-hero').innerText()}`.replace(/\n/g, ' '));

  // History keeps it, with the score the results gave it, a dot for each strum, and the
  // progression's chords as they're written; and still has it after a reload.
  const score = await results.locator('.hero-value').first().innerText();
  const runs = page.locator('#rhythmHistoryList .run-item');
  await expect(runs).toHaveCount(1);
  await expect(runs).toContainText('G – D – Em – C, Quarter notes, 120 bpm', { useInnerText: true });
  await expect(runs).not.toContainText('stopped early');
  await expect(runs.locator('.run-score')).toHaveText(score);
  await expect(runs.locator('.dot')).toHaveCount(16);
  await page.reload();
  await expect(runs).toHaveCount(1);
  await expect(runs.locator('.run-score')).toHaveText(score);
  await expect(page.locator('#rhythmHistoryRuns')).toHaveText('1');
});

test('rhythm: a run stopped after a bar is kept in History as stopped early', async ({ page }) => {
  await page.addInitScript(seed, { progression: 'pop', pattern: 'whole', bpm: 120, repeats: 1 });
  await openRhythm(page);
  const shapes = await page.evaluate(async () => {
    const { chordOf } = await import('/src/common/chords/chords.ts');
    return ['G', 'D', 'Em', 'C'].map((id) => chordOf(id).frets);
  });
  await prepareRun(page, shapes);
  await page.locator('#rhythmStart').click();
  await playRun(page);
  const last = page.locator('#rhythmLast');
  await expect(last, 'the first bar judged').not.toBeEmpty({ timeout: 10_000 });
  await expect(last, 'a clean bar: the check icon, then its chord').toHaveText('G: Clean');
  await expect(last.locator('svg.check')).toBeVisible();
  await page.locator('#rhythmStart').click();

  const results = page.locator('#rhythmResults');
  await expect(results).toContainText('Run stopped');
  const bars = await results.locator('.bar-results li').count();
  const runs = page.locator('#rhythmHistoryList .run-item');
  await expect(runs).toHaveCount(1);
  await expect(runs).toContainText('stopped early');
  await expect(runs.locator('.rhythm-strip > li'), 'the bars played, a strum each').toHaveCount(bars);
  await expect(runs.locator('.dot')).toHaveCount(bars);
});

test('rhythm: History exports everything kept, and Clear deletes only the Rhythm runs', async ({ page }) => {
  const bar = (chordId: string, offsets: (number | null)[]) => ({ chordId, result: 'clean', offsets });
  const rhythm = [
    { started: Date.now() - 120_000, seconds: 8, complete: true, progression: 'G – D – Em – C', pattern: 'Quarter notes', bpm: 120, extra: 0, bars: ['G', 'D', 'Em', 'C'].map((id) => bar(id, [0, 0.01, 0.02, 0.1])) },
    { started: Date.now() - 60_000, seconds: 3, complete: false, progression: 'Am – G – C – E', pattern: 'Whole notes', bpm: 90, extra: 0, bars: [bar('Am', [null])] },
  ];
  const chords = [{ started: Date.now() - 180_000, seconds: 30, mode: 'challenge', limit: 3, order: 'random', hard: false, planned: 2, complete: true, chords: ['C', 'G'], results: ['correct', 'correct'], times: [1.2, 1.4] }];
  await page.addInitScript(
    ([r, c]) => {
      if (sessionStorage.getItem('seeded')) return;
      localStorage.setItem('helio:rhythm:v1', JSON.stringify(r));
      localStorage.setItem('helio:runs:v1', JSON.stringify(c));
      sessionStorage.setItem('seeded', '1');
    },
    [rhythm, chords],
  );
  await page.goto('/#rhythm');
  const runs = page.locator('#rhythmHistoryList .run-item');
  await expect(runs).toHaveCount(2);
  await expect(runs.first(), 'newest first').toContainText('Am – G – C – E, Whole notes, 90 bpm, stopped early');
  await expect(runs.nth(1).locator('.run-score'), 'three strums in four on the beat').toHaveText('75%');
  await expect(page.locator('#rhythmHistoryRuns')).toHaveText('2');
  await page.locator('#rhythmHistoryLegend').click();
  await expect(page.locator('#rhythmHistoryLegendPopover li'), 'its dots’ colours').toHaveText(['Within 30 ms', 'Within 60 ms', 'Early or late', 'Missed']);
  await page.keyboard.press('Escape');

  const download = page.waitForEvent('download');
  await page.locator('#rhythmHistoryExport').click();
  const data = JSON.parse(await readFile(await (await download).path(), 'utf8'));
  expect(data.rhythm, 'the Rhythm runs').toEqual(rhythm);
  expect(data.runs, 'and the Chords runs').toEqual(chords);

  let asked = '';
  page.once('dialog', (dialog) => {
    asked = dialog.message();
    void dialog.accept();
  });
  await page.locator('#rhythmHistoryClear').click();
  await expect(page.locator('#rhythmHistoryEmpty')).toHaveText('No runs yet.');
  await expect(page.locator('#rhythmHistoryBody')).toBeHidden();
  await expect(page.locator('#rhythmHistoryActions')).toBeHidden();
  expect(asked).toContain('Delete all saved Rhythm runs');
  expect(asked).toContain('Your Chords history, your Drills runs and your settings are kept');

  await page.reload();
  await expect(page.locator('#rhythmHistoryEmpty')).toBeVisible();
  await page.goto('/#trainer');
  await expect(page.locator('#historyBody'), 'the Chords history is kept').toBeVisible();
  await expect(page.locator('#totalRuns')).toHaveText('1');
});

test('rhythm: the Legend button opens what the lane’s colours mean, Escape closes it, and a run goes on with it open', async ({ page }) => {
  await page.addInitScript(seed, { progression: 'pop', pattern: 'quarters', repeats: 1 });
  await page.goto('/#rhythm');
  const legend = page.locator('#rhythmStage #rhythmLegend');
  const key = page.locator('#rhythmLegendPopover');
  await expect(key, 'hidden until the button is pressed').toBeHidden();
  await expect(legend).toHaveAttribute('aria-expanded', 'false');
  await legend.click();
  await expect(key).toBeVisible();
  await expect(legend).toHaveAttribute('aria-expanded', 'true');
  await expect(key.locator('li')).toHaveText(['Within 30 ms', 'Within 60 ms', 'Early or late', 'Missed']);
  // The app drops a clicked button's focus a moment after the click: Escape comes after that, as it does from a player.
  await expect(legend, 'a click leaves no focus on the button, so Space is the run’s').not.toBeFocused();
  await page.keyboard.press('Escape');
  await expect(key).toBeHidden();
  await expect(legend, 'Escape gives the button back its focus').toBeFocused();
  await expect(page.locator('#rhythmWhere'), 'the chords as they’re written').toHaveText('G – D – Em – C, 1× through', { useInnerText: true });

  // Space on the button opens the legend, and starts no run.
  await expect(page.locator('#micBadge')).toHaveText('Listening');
  await page.keyboard.press('Space');
  await expect(key).toBeVisible();
  await expect(page.locator('#rhythmStart')).toContainText('Start');
  await page.keyboard.press('Escape');

  // Opened during the count-in, it stays open, and the run carries on into its first bar.
  await page.locator('#rhythmStart').click();
  await expect(page.locator('#rhythmWhere')).toHaveText('Count-in');
  await legend.click();
  await expect(key).toBeVisible();
  await expect(page.locator('#rhythmWhere')).toHaveText('Bar 1 of 4', { timeout: 10_000 });
  await expect(key).toBeVisible();

  // Stopped before a bar is played to its end: nothing to keep.
  await page.keyboard.press('Space');
  await expect(page.locator('#rhythmStart')).toContainText('Start');
  await expect(page.locator('#rhythmHistoryEmpty')).toBeVisible();
});

test('rhythm: a bar with a wrong note is called out', async ({ page }) => {
  await page.addInitScript(seed, { progression: 'pop', pattern: 'whole', bpm: 120, repeats: 1 });
  await openRhythm(page);
  const shapes = await page.evaluate(async () => {
    const { chordOf } = await import('/src/common/chords/chords.ts');
    return [...['G', 'D', 'Em'].map((id) => chordOf(id).frets), [-1, 3, 2, 0, 1, 1]]; // C with an F on top
  });
  await prepareRun(page, shapes);
  await page.locator('#rhythmStart').click();
  await playRun(page);

  const results = page.locator('#rhythmResults');
  await expect(results).toBeVisible({ timeout: 15_000 });
  await expect(results).toContainText('3/4');
  await expect(results.locator('.bar-results li.issue')).toHaveCount(1);
  await expect(results.locator('.bar-results li.issue')).toContainText('C');
  await expect(results.locator('.bar-results li.issue')).toContainText('Stray F');
});

test('rhythm: a progression and strumming pattern of your own', async ({ page }) => {
  await page.addInitScript(seed, { progression: 'pop', pattern: 'whole', bpm: 120, repeats: 1 });
  await openRhythm(page);
  const bars = page.locator('#barEdit > li');
  const slots = page.locator('#strumEdit button');
  await expect(bars).toHaveCount(4);

  // Bars: G – C, from G – D – Em – C.
  await page.getByRole('button', { name: 'Remove bar 4' }).click();
  await page.getByRole('button', { name: 'Remove bar 3' }).click();
  await choose(page.getByLabel('Bar 2', { exact: true }), 'C');
  await expect(bars).toHaveCount(2);
  await expect(page.locator('#rhythmProgression')).toHaveText('Custom');
  await expect(page.getByRole('button', { name: 'Remove bar 1' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Add a bar' })).toBeEnabled();

  // Strums: down on 1 (the preset's), and a slot tapped through rest → down → up → rest → down,
  // drawn the same in the editor and the lane: a dot for a rest, an arrow the way it's strummed.
  const draws = async (slot: number, icon: string) => {
    for (const drawn of [slots.nth(slot), page.locator('#rhythmLane li').nth(slot)]) await expect(drawn.locator(`svg.icon-${icon}`)).toBeVisible();
  };
  await expect(slots.nth(4)).toHaveAccessibleName('3: rest');
  await draws(4, 'dot');
  await slots.nth(4).click();
  await expect(slots.nth(4)).toHaveAccessibleName('3: down');
  await draws(4, 'arrow-down');
  await slots.nth(4).click();
  await expect(slots.nth(4)).toHaveAccessibleName('3: up');
  await draws(4, 'arrow-up');
  await slots.nth(4).click();
  await slots.nth(4).click();
  await expect(slots.nth(4)).toHaveAccessibleName('3: down');
  await expect(page.locator('#rhythmPattern')).toHaveText('Custom');
  await expect(page.locator('#rhythmLane .strum')).toHaveCount(2);
  await expect(page.locator('#rhythmWhere')).toHaveText('G – C, 1× through');

  // A preset, then Custom again, brings yours back.
  await choose(page.locator('#rhythmPattern'), 'Eighth notes');
  await expect(page.locator('#rhythmLane .strum')).toHaveCount(8);
  await choose(page.locator('#rhythmPattern'), 'Custom');
  await expect(page.locator('#rhythmLane .strum')).toHaveCount(2);

  const shapes = await page.evaluate(async () => {
    const { chordOf } = await import('/src/common/chords/chords.ts');
    return ['G', 'C'].map((id) => chordOf(id).frets);
  });
  await prepareRun(page, shapes);
  await page.locator('#rhythmStart').click();
  await expect(slots.first()).toBeDisabled();
  await expect(page.getByLabel('Bar 1', { exact: true })).toBeDisabled();
  await playRun(page);

  const results = page.locator('#rhythmResults');
  await expect(results).toBeVisible({ timeout: 15_000 });
  await expect(results).toContainText('Custom (D···D···)');
  await expect(results).toContainText('4 of 4 heard');
  await expect(results).toContainText('2/2');

  // It's kept for next time.
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('helio:settings:v1') ?? '{}'));
  expect(saved).toMatchObject({ progression: 'custom', customProgression: ['G', 'C'], pattern: 'custom' });
});

test('rhythm: a strumming pattern in sixteenths', async ({ page }) => {
  await page.addInitScript(seed, { progression: 'custom', customProgression: ['G', 'C'], pattern: 'whole', bpm: 100, repeats: 1 });
  await openRhythm(page);
  const slots = page.locator('#strumEdit button');
  const lane = page.locator('#rhythmLane li');
  const grid = page.locator('#gridSeg');
  await expect(grid.getByRole('button', { name: 'Eighths' })).toHaveAttribute('aria-pressed', 'true');
  await expect(slots).toHaveCount(8);

  // Sixteenths: the preset's strum stays on 1, and the tempo comes down to what sixteenths
  // can be played at.
  await grid.getByRole('button', { name: 'Sixteenths' }).click();
  await expect(grid.getByRole('button', { name: 'Sixteenths' })).toHaveAttribute('aria-pressed', 'true');
  await expect(slots).toHaveCount(16);
  await expect(lane).toHaveCount(16);
  await expect(page.locator('#strumEdit .count')).toHaveText([...'1e&a2e&a3e&a4e&a']);
  await expect(page.locator('#rhythmPattern')).toHaveText('Custom');
  await expect(page.locator('#bpmValue')).toHaveValue('70');
  await expect(page.locator('#bpmUp'), 'as fast as sixteenths can be heard').toBeDisabled();

  // Strums on the e and a: up on the a of 1, down on the e of 2, down on 3, up on the a of
  // 3, down on the e of 4.
  for (const [slot, taps] of [[3, 2], [5, 1], [8, 1], [11, 2], [13, 1]]) {
    for (let n = 0; n < taps; n++) await slots.nth(slot).click();
  }
  await expect(slots.nth(0)).toHaveAccessibleName('1: down');
  await expect(slots.nth(3)).toHaveAccessibleName('1 a: up');
  await expect(slots.nth(5)).toHaveAccessibleName('2 e: down');
  await expect(slots.nth(6)).toHaveAccessibleName('2 and: rest');
  await expect(page.locator('#rhythmLane .strum')).toHaveCount(6);

  const shapes = await page.evaluate(async () => {
    const { chordOf } = await import('/src/common/chords/chords.ts');
    return ['G', 'C'].map((id) => chordOf(id).frets);
  });
  await prepareRun(page, shapes);
  await page.locator('#rhythmStart').click();
  await expect(grid.getByRole('button', { name: 'Eighths' })).toBeDisabled();
  await playRun(page);

  const results = page.locator('#rhythmResults');
  await expect(results).toBeVisible({ timeout: 15_000 });
  await expect(results).toContainText('Custom (D··U·D··D··U·D··) 70 bpm');
  await expect(results).toContainText('12 of 12 heard');
  await expect(results).toContainText('2/2');
  await expect(results.locator('.bar-results li').first().locator('.dot')).toHaveCount(6);
  await expect(results.locator('.bar-results .dot.missed')).toHaveCount(0);
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('helio:settings:v1') ?? '{}'));
  expect(saved).toMatchObject({ pattern: 'custom', bpm: 70, customPattern: [...'D··U·D··D··U·D··'].map((c) => (c === '·' ? null : c)) });

  // Back to eighths: the strums on the e and a go, those on 1 and 3 stay.
  await grid.getByRole('button', { name: 'Eighths' }).click();
  await expect(lane).toHaveCount(8);
  await expect(page.locator('#rhythmLane .strum')).toHaveCount(2);
  await expect(page.locator('#bpmUp'), 'eighths can go faster').toBeEnabled();
});

test('rhythm: a pattern of your own saved in eighths loads as it was', async ({ page }) => {
  const customPattern: Slot[] = ['D', null, null, 'U', 'D', null, null, 'U'];
  await page.addInitScript(seed, { progression: 'pop', pattern: 'custom', customPattern, bpm: 120 });
  await page.goto('/#rhythm');
  await expect(page.locator('#rhythmPattern')).toHaveText('Custom');
  await expect(page.locator('#gridSeg [aria-pressed="true"]')).toHaveText('Eighths');
  await expect(page.locator('#bpmValue')).toHaveValue('120');
  await expect(page.locator('#rhythmLane li')).toHaveCount(8);
  await expect(page.locator('#rhythmLane .strum')).toHaveCount(4);
  await expect(page.locator('#strumEdit .count')).toHaveText([...'1&2&3&4&']);
  await expect(page.locator('#strumEdit button').nth(3)).toHaveAccessibleName('2 and: up');
});

test('rhythm: the strumming pattern is picked from its list by keyboard, and Space there starts no run', async ({ page }) => {
  await page.addInitScript(seed, { progression: 'pop', pattern: 'quarters', repeats: 1 });
  await page.goto('/#rhythm');
  await expect(page.locator('#micBadge')).toHaveText('Listening');
  const pattern = page.locator('#rhythmPattern');
  const list = page.locator('#rhythmPatternList');
  const rows = list.locator('.dropdown-pick');
  await expect(pattern).toHaveAccessibleName('Strumming Quarter notes');

  // Down opens the list on the pattern played. The arrows, Home and End move through it, round its ends.
  await pattern.focus();
  await page.keyboard.press('ArrowDown');
  await expect(list).toBeVisible();
  await expect(rows).toHaveText(['Whole notes', 'Quarter notes', 'Eighth notes', 'D · DU · UDU', 'D · D · DU · D', 'Custom']);
  await expect(rows.nth(1), 'the pattern played has the focus').toBeFocused();
  await page.keyboard.press('ArrowDown');
  await expect(rows.nth(2)).toBeFocused();
  await page.keyboard.press('End');
  await expect(rows.last()).toBeFocused();
  await page.keyboard.press('ArrowDown');
  await expect(rows.first(), 'down from the last row is the first').toBeFocused();
  await page.keyboard.press('ArrowUp');
  await expect(rows.last()).toBeFocused();
  await page.keyboard.press('Home');
  await expect(rows.first()).toBeFocused();

  // Escape closes it and changes nothing. Enter picks, closes it and gives the button its focus back.
  await page.keyboard.press('Escape');
  await expect(list).toBeHidden();
  await expect(pattern).toBeFocused();
  await expect(pattern).toHaveText('Quarter notes');
  await page.keyboard.press('ArrowDown');
  await expect(rows.nth(1)).toBeFocused();
  await page.keyboard.press('ArrowDown');
  await expect(rows.nth(2)).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(list).toBeHidden();
  await expect(pattern).toBeFocused();
  await expect(pattern).toHaveText('Eighth notes');
  await expect(page.locator('#rhythmLane .strum')).toHaveCount(8);

  // Space on the button opens the list, and Space on a row picks it: neither starts a run.
  await page.keyboard.press('Space');
  await expect(list).toBeVisible();
  await expect(rows.nth(2)).toBeFocused();
  await page.keyboard.press('ArrowUp');
  await page.keyboard.press('Space');
  await expect(list).toBeHidden();
  await expect(pattern).toHaveText('Quarter notes');
  await expect(page.locator('#rhythmStart')).toContainText('Start');
});

test('rhythm: sixteenths fit a phone, in two rows of eight', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.addInitScript(seed, { pattern: 'custom', customPattern: Array(16).fill('D'), bpm: 60 });
  await page.goto('/#rhythm');
  await expect(page.locator('#rhythmLane li')).toHaveCount(16);
  expect(await page.evaluate(() => document.documentElement.scrollWidth), 'page width').toBeLessThanOrEqual(375);
  for (const slots of ['#rhythmLane li', '#strumEdit button']) {
    const tops = await page.locator(slots).evaluateAll((all) => all.map((el) => Math.round(el.getBoundingClientRect().top)));
    expect(new Set(tops.slice(0, 8)).size, `${slots}: beats 1 and 2 in a row`).toBe(1);
    expect(new Set(tops.slice(8)).size, `${slots}: beats 3 and 4 in a row`).toBe(1);
    expect(tops[8], `${slots}: beats 3 and 4 below`).toBeGreaterThan(tops[0]);
  }
});

test('rhythm: a pattern of only rests asks for a strum instead of starting', async ({ page }) => {
  await page.addInitScript(seed, { progression: 'pop', pattern: 'whole' });
  await openRhythm(page);
  await page.locator('#strumEdit button').first().click(); // down → up
  await page.locator('#strumEdit button').first().click(); // up → rest
  await page.locator('#rhythmStart').click();
  await expect(page.locator('#rhythmStatus')).toContainText('all rests');
  await expect(page.locator('#rhythmStart')).toContainText('Start');
});

test('rhythm: switching views stops a run; the tuner button opens and closes the tuner; the view menu works by mouse and keyboard', async ({ page }) => {
  await page.goto('/#rhythm');
  await expect(page.locator('#micBadge')).toHaveText('Listening');
  await page.keyboard.press('Space');
  await expect(page.locator('#rhythmStart')).toContainText('Stop');
  await expect(page.locator('#rhythmProgression')).toBeDisabled();
  await expect(page.locator('#rhythmWhere')).toHaveText('Count-in');
  await expect(page.locator('#rhythmStart .countdown-count'), 'the count-in counts its clicks down on Stop').toHaveText(/^[1-4]$/);

  const button = page.locator('#viewBtn');
  const menu = page.locator('#viewMenu');
  await expect(button).toHaveText('Rhythm');

  // The tuner has its own button beside Settings: it stops the run, and closes back to the view it came from.
  const tunerBtn = page.locator('#tunerBtn');
  await tunerBtn.click();
  await expect(tunerBtn).toHaveAttribute('aria-pressed', 'true');
  await expect(page).toHaveURL(/#tuner$/);
  await expect(page.locator('#tunerView')).toBeVisible();
  await expect(button).toHaveText('Rhythm');
  await tunerBtn.click();
  await expect(tunerBtn).toHaveAttribute('aria-pressed', 'false');
  await expect(page).toHaveURL(/#rhythm$/);
  await expect(page.locator('#rhythmStart')).toContainText('Start');
  await expect(page.locator('#rhythmProgression')).toBeEnabled();

  // The menu holds the views; picking one closes the tuner.
  await tunerBtn.click();
  await button.click();
  await expect(menu).toBeVisible();
  await expect(menu.getByRole('menuitemradio')).toHaveCount(5);
  await expect(page.locator('#tabRhythm')).toBeFocused();
  await page.locator('#tabRhythm').click();
  await expect(menu).toBeHidden();
  await expect(page.locator('#tunerView')).toBeHidden();
  await expect(tunerBtn).toHaveAttribute('aria-pressed', 'false');
  await expect(page).toHaveURL(/#rhythm$/);

  // Keyboard: open with ↓, move with the arrows (wrapping), pick with Enter, close with Escape.
  await expect(button, 'a click in the menu leaves no focus on the button either').not.toBeFocused();
  await button.focus();
  await page.keyboard.press('ArrowDown');
  await expect(page.locator('#tabRhythm')).toBeFocused();
  await page.keyboard.press('ArrowDown');
  await expect(page.locator('#tabLearn')).toBeFocused();
  await page.keyboard.press('ArrowDown');
  await expect(page.locator('#tabToday')).toBeFocused();
  await page.keyboard.press('ArrowDown');
  await expect(page.locator('#tabDrills')).toBeFocused();
  await page.keyboard.press('ArrowDown');
  await expect(page.locator('#tabTrainer')).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(menu).toBeHidden();
  await expect(button).toBeFocused();
  await expect(button).toHaveText('Chords');
  await expect(page.locator('#tabTrainer')).toHaveAttribute('aria-checked', 'true');

  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Escape');
  await expect(menu).toBeHidden();
  await expect(button).toHaveText('Chords');

  // A click outside closes it without changing the view.
  await button.click();
  await page.locator('#trainerView').click({ position: { x: 5, y: 5 } });
  await expect(menu).toBeHidden();

  await button.click();
  await page.locator('#tabRhythm').click();
  await expect(page.locator('#rhythmStart')).toContainText('Start');
  await expect(page.locator('#rhythmProgression')).toBeEnabled();
});
