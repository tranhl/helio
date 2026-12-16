/** Drills: Repeats, a run played several times through with no stop; the stage, This run and History with it; and Today's block, once through. */
import { readFile } from 'node:fs/promises';
import { test, expect } from './fixtures.ts';
import './drills.types.ts';

test("drills: Repeats, in the run's settings, plays a run 1× to 8× through; each exercise keeps its own, and the run's length shows beside its notes", async ({ page }) => {
  await page.addInitScript(() => {
    if (!localStorage.getItem('helio:drills:v1')) localStorage.setItem('helio:drills:v1', JSON.stringify({ spider: { pattern: '1234', fret: 5, notes: 'eighths', bpm: 120 }, ladder: false }));
  });
  await page.goto('/#drills');
  await expect(page.locator('#micBadge')).toHaveText('Listening');
  const repeats = page.locator('#drillsRepeats');
  const [fewer, more] = [page.locator('#drillsFewer'), page.locator('#drillsMore')];
  const meter = page.locator('#drillsMeter');

  // Once through, as a run always was: no length, no repeat on the line over the neck, no row of them over the map.
  await expect(page.locator('#drillsRepeatsLabel')).toHaveText('Repeats');
  await expect(repeats).toHaveAccessibleName('Repeats');
  await expect(repeats).toHaveText('1×');
  await expect(fewer).toBeDisabled();
  await expect(meter).toHaveText('120 bpm eighths 44 notes');
  await expect(page.locator('#drillsPos')).toHaveText('Down, frets 5 to 8');
  await expect(page.locator('#drillsMap .map-repeats')).toHaveCount(0);

  // Twice through: the plain walk goes on from the A string, 40 notes more, 21 s of eighths at 120.
  await more.click();
  await expect(repeats).toHaveText('2×');
  await expect(meter).toHaveText('120 bpm eighths 84 notes 0:21');
  await expect(page.locator('#drillsPos')).toHaveText('Down, frets 5 to 8 Repeat 1 of 2');
  await expect(page.locator('#drillsTab .tab-note'), 'the tab is the whole run').toHaveCount(84);
  await expect(page.locator('#drillsTab .tab-turn.repeat'), 'the second time through starting at a rule of its own').toHaveCount(1);
  await expect(page.locator('#drillsTab .tab-pass').filter({ hasText: /^Repeat/ })).toHaveText(['Repeat 2, down, frets 5 to 8']);
  await expect(page.locator('#drillsNeck .walk-dot'), 'the neck: the first time through, and the A string the second starts on').toHaveCount(48);
  await expect(page.locator('#drillsMap .map-repeat'), 'a mark a time through over the map').toHaveCount(2);
  await expect(page.locator('#drillsMap .map-repeat.on')).toHaveCount(1);
  await expect(page.locator('#drillsMap .map-mark'), "the map, the first time's eleven groups").toHaveCount(11);

  // Up to eight: 324 notes, 1:21.
  for (let n = 3; n <= 8; n++) await more.click();
  await expect(repeats).toHaveText('8×');
  await expect(more).toBeDisabled();
  await expect(meter).toHaveText('120 bpm eighths 324 notes 1:21');

  // The scale keeps its own: once through, till it's picked to play more.
  await page.locator('#drillsBox').getByRole('button', { name: /^Box 1,/ }).click();
  await expect(page.locator('#drillsStage')).toHaveAttribute('aria-label', 'Scale');
  await expect(repeats).toHaveText('1×');
  await expect(meter).toHaveText('60 bpm eighths 33 notes');
  await more.click();
  await more.click();
  await expect(meter, 'its lowest note once at each join: 33, then 32 and 32').toHaveText('60 bpm eighths 97 notes 0:49');
  await page.locator('#drillsPattern').getByRole('button', { name: '1 2 3 4' }).click();
  await expect(repeats).toHaveText('8×');

  // Kept: each its own, read back on a reload; once through kept as nothing, as picks were.
  await page.reload();
  await expect(repeats).toHaveText('8×');
  await page.locator('#drillsBox').getByRole('button', { name: /^Box 1,/ }).click();
  await expect(repeats).toHaveText('3×');
  const kept = () => page.evaluate(() => JSON.parse(localStorage.getItem('helio:drills:v1') ?? '{}'));
  expect(await kept()).toMatchObject({ spider: { repeats: 8 }, scale: { repeats: 3 } });
  await fewer.click();
  await fewer.click();
  await expect(repeats).toHaveText('1×');
  expect((await kept()).scale, 'once through: none kept').not.toHaveProperty('repeats');
  await expect(meter).toHaveText('60 bpm eighths 33 notes');

  // The Preview steps through once.
  await page.locator('#drillsPattern').getByRole('button', { name: '1 2 3 4' }).click();
  await page.locator('#drillsPreview').click();
  await expect(page.locator('#drillsWhere')).toHaveText(/^Preview\snote\s\d+\sof\s44$/);
  await page.locator('#drillsPreview').click();
});

test('drills: a walk played twice through runs on with no stop, the line and the neck turning to the next time at the join; This run folds each time, History draws each beside an older run, kept on a reload and in Export', async ({
  page,
}) => {
  test.setTimeout(90_000);
  await page.addInitScript(() => {
    if (!localStorage.getItem('helio:drills:v1'))
      localStorage.setItem('helio:drills:v1', JSON.stringify({ spider: { pattern: '1234', fret: 5, notes: 'eighths', bpm: 120, repeats: 2 }, ladder: false }));
    if (!localStorage.getItem('helio:drill-runs:v1')) {
      const older = { kind: 'spider', pattern: '1234', fret: 5, started: Date.now() - 600_000, seconds: 25, notes: 'eighths', bpm: 120, ladder: false, today: false };
      localStorage.setItem('helio:drill-runs:v1', JSON.stringify([{ ...older, offsets: Array(44).fill(0), wrong: [], extras: 0 }]));
    }
  });
  await page.goto('/#drills');
  await expect(page.locator('#micBadge')).toHaveText('Listening');
  await expect(page.locator('#drillsMeter')).toHaveText('120 bpm eighths 84 notes 0:21');

  // The plain walk twice, the second from the A string: every note played in time, but the second time's 29th, the D's fret 5 on the way back, not played.
  const MISSED = 44 + 28;
  const steady = await page.evaluate(async () => {
    const { planRun } = await import('/src/today/timing.ts');
    const { repeatRun } = await import('/src/drills/repeats.ts');
    const { run } = repeatRun({ kind: 'spider', pattern: { order: '1234', strings: [0, 0, 0, 0], reverse: false, mirror: false, upTheNeck: false }, fret: 5, notes: 'eighths' }, 2);
    const plan = planRun(run.notes, { bpm: 120, perBeat: 2 });
    const ids: number[] = [];
    for (const [i, note] of plan.notes.entries()) {
      const frets = [-1, -1, -1, -1, -1, -1];
      frets[note.string] = note.fret;
      ids.push(await window.fakeMic.prepare(frets, { until: plan.slot, strumMs: 0, pick: 0.4, length: 24000, seed: 1300 + i }));
    }
    window.preparedWalk = { plan, ids };
    return { first: plan.notes[0].at, slot: plan.slot, gaps: [...new Set(plan.notes.slice(1).map((note, i) => Math.round((note.at - plan.notes[i].at) * 1000)))] };
  });
  // One plan, the click steady across the join: each note a slot after the one before, the first on the downbeat, after the one count-in. The run
  // heard as this plan has it, but for the note not played, shows the stage played it.
  expect(steady.gaps).toEqual([Math.round(steady.slot * 1000)]);
  expect(steady.first).toBe(0);
  await page.keyboard.press('Space');
  await expect(page.locator('#drillsNeck')).toHaveAttribute('data-downbeat', /\d/);
  await page.evaluate((missed) => {
    const { plan, ids } = window.preparedWalk;
    const downbeat = Number(document.getElementById('drillsNeck')?.dataset.downbeat);
    const now = performance.now();
    plan.notes.forEach((note, i) => i !== missed && window.fakeMic.play(ids[i], (downbeat - now) / 1000 + note.at));
  }, MISSED);
  await expect(page.locator('#drillsMore'), "the run's settings stay as they are while it plays").toBeDisabled();
  await expect(page.locator('#drillsFewer')).toBeDisabled();

  // The first time through: the line says so, the neck holds it and the A string the next starts on.
  const repeat = page.locator('#drillsRepeat');
  await expect(repeat).toHaveText('Repeat 1 of 2');
  await expect(page.locator('#drillsNeck .walk-dot')).toHaveCount(48);
  // Across the join: the second, from the A string, the neck holding its 40 notes alone.
  await expect(repeat).toHaveText('Repeat 2 of 2', { timeout: 20_000 });
  await expect(page.locator('#drillsStart .countdown-count'), 'no count-in again').toHaveCount(0);
  await expect(page.locator('#drillsPos')).toContainText('Down, frets 5 to 8');
  await expect(page.locator('#drillsNeck .walk-dot')).toHaveCount(40);
  await expect(page.locator('#drillsMap .map-repeat.on')).toHaveCount(1);
  await expect(page.locator('#drillsMap .map-repeat').nth(1)).toHaveClass(/on/);
  await expect(page.locator('#drillsRuns')).toHaveText('1', { timeout: 25_000 });

  // Over: 83 of 84; the neck counts each place over both times; This run a fold a time, each with its own count.
  await expect(page.locator('#drillsGood')).toHaveText('83/84');
  await expect(page.locator('#drillsNeck [title="D string, fret 5, played 4 times, 1 not right and in time"]')).toHaveCount(1);
  await expect(
    page.locator('#drillsNeck [title="low E string, fret 5, played 3 times, each right and in time"]'),
    'the low E: down, back, back again; once at the join',
  ).toHaveCount(1);
  const folds = page.locator('#drillsRunTab .run-repeat');
  await expect(folds.locator('summary')).toHaveText(['Repeat 1 44 of 44', 'Repeat 2 39 of 40']);
  await expect(folds.locator('summary').nth(1)).toHaveAccessibleName('Repeat 2: 39 of 40 right and in time');
  await expect(folds.locator('.repeat-strip li')).toHaveCount(84);
  await expect(folds.nth(1).locator('.repeat-strip li.missed')).toHaveCount(1);
  await expect(page.locator('#drillsRunTab .run-tab'), 'closed, to start with').toHaveCount(0);
  await folds.nth(1).locator('summary').click();
  await expect(page.locator('#drillsRunTab2'), 'opened, the time through as tab').toBeVisible();
  await expect(page.locator('#drillsRunTab2 .run-note.missed')).toHaveCount(1);

  // Between runs, any note can be brought to the line: a mark of the first time through, and the neck turns back to it.
  await page.locator('#drillsMap .map-sliver').nth(2).click();
  await expect(page.locator('#drillsMap .map-repeat').nth(0)).toHaveClass(/on/);

  // History: the run a row a time through, lined up note for note; the older, once through, a tick a note as before.
  const rows = page.locator('#drillsHistoryList').getByRole('row');
  await expect(rows).toHaveCount(5);
  await expect(rows.nth(1).getByRole('cell').nth(1)).toHaveText('1 2 3 4 fret 5 2× through');
  await expect(rows.nth(2).locator('.repeat-strip')).toHaveCount(2);
  await expect(rows.nth(2).locator('.repeat-strip').nth(0).locator('li')).toHaveCount(44);
  await expect(rows.nth(2).locator('.repeat-strip').nth(1).locator('li')).toHaveCount(40);
  await expect(rows.nth(2).locator('.repeat-strip li.missed')).toHaveAttribute('title', `Note ${MISSED + 1}, not heard`);
  const lined = await rows.nth(2).evaluate((row) => {
    const [first, second] = [...row.querySelectorAll('.repeat-strip')].map((strip) => [...strip.querySelectorAll('li')].map((li) => Math.round(li.getBoundingClientRect().left)));
    return second.every((x, k) => x === first[k + 4]);
  });
  expect(lined, "the second's ticks under the first's, from the first's fifth on").toBe(true);
  await expect(rows.nth(3).getByRole('cell').nth(1)).toHaveText('1 2 3 4 fret 5');
  await expect(rows.nth(4).locator('.drill-strip li')).toHaveCount(44);
  await expect(rows.nth(4).locator('.repeat-strip')).toHaveCount(0);

  // Kept across a reload, and in Export, each as it was.
  await page.reload();
  await expect(rows.nth(1).getByRole('cell').nth(1)).toHaveText('1 2 3 4 fret 5 2× through');
  await expect(rows.nth(2).locator('.repeat-strip li')).toHaveCount(84);
  const download = page.waitForEvent('download');
  await page.locator('#drillsHistoryExport').click();
  const data = JSON.parse(await readFile(await (await download).path(), 'utf8'));
  expect(data.drills.map((run: { repeats?: number; offsets: unknown[] }) => [run.repeats, run.offsets.length])).toEqual([
    [undefined, 44],
    [2, 84],
  ]);
});

test("today: Drills plays Today's walk once through, whatever times through the walk was last picked to play", async ({ page }) => {
  await page.addInitScript(() => {
    if (!localStorage.getItem('helio:drills:v1')) localStorage.setItem('helio:drills:v1', JSON.stringify({ spider: { pattern: '1234', fret: 5, notes: 'eighths', bpm: 120, repeats: 4 }, ladder: true }));
  });
  await page.goto('/#drills');
  await expect(page.locator('#drillsRepeats')).toHaveText('4×');
  await page.goto('/#today');
  await page.locator('#todayBlocks li[data-kind="spider"]').getByRole('button', { name: 'Go to Drills' }).click();
  await expect(page).toHaveURL(/#drills$/);
  await expect(page.locator('#drillsRepeats')).toHaveText('1×');
  await expect(page.locator('#drillsMeter')).toHaveText(/ 44 notes$/);
});
