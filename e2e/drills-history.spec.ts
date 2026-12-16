/** Drills: a walk played to the end, kept in History; and Clear. */
import { test, expect } from './fixtures.ts';
import './drills.types.ts';

test('drills: a walk played to the end is kept in History, as the stage had it, a tick for each note; Clear deletes the runs and leaves the ladder', async ({ page }) => {
  await page.addInitScript(() => {
    if (!localStorage.getItem('helio:ladder:v1')) localStorage.setItem('helio:ladder:v1', JSON.stringify({ 'spider:1234.0101r': { bpm: 120, clean: 0 } }));
    if (!localStorage.getItem('helio:drills:v1'))
      localStorage.setItem('helio:drills:v1', JSON.stringify({ pattern: '1234.0101r', fret: 5, notes: 'eighths', ladder: true, bpm: 60, advanced: false, orders: [] }));
  });
  await page.goto('/#drills');
  await expect(page.locator('#micBadge')).toHaveText('Listening');
  const empty = page.locator('#drillsHistoryEmpty');
  await expect(empty, 'nothing played yet').toHaveText('No runs yet.');
  await expect(page.locator('#drillsHistoryActions')).toBeHidden();
  await expect(page.locator('#drillsWhere')).toHaveText('Spider walk 1 2 3 4 two strings reversed from fret 5');

  // Two strings across, reversed on the way back up, played clean.
  await page.evaluate(async () => {
    const { planRun } = await import('/src/today/timing.ts');
    const { spiderWalk } = await import('/src/today/exercises.ts');
    const plan = planRun(spiderWalk(5, { order: '1234', strings: [0, 1, 0, 1], reverse: true, mirror: false, upTheNeck: false }), { bpm: 120, perBeat: 2 });
    const ids: number[] = [];
    for (const [i, note] of plan.notes.entries()) {
      const frets = [-1, -1, -1, -1, -1, -1];
      frets[note.string] = note.fret;
      ids.push(await window.fakeMic.prepare(frets, { until: plan.slot, strumMs: 0, pick: 0.4, length: 24000, seed: 500 + i }));
    }
    window.preparedWalk = { plan, ids };
  });
  await page.keyboard.press('Space');
  await expect(page.locator('#drillsNeck')).toHaveAttribute('data-downbeat', /\d/);
  await page.evaluate(() => {
    const { plan, ids } = window.preparedWalk;
    const downbeat = Number(document.getElementById('drillsNeck')?.dataset.downbeat);
    const now = performance.now();
    plan.notes.forEach((note, i) => window.fakeMic.play(ids[i], (downbeat - now) / 1000 + note.at));
  });
  await expect(page.locator('#drillsSay')).toContainText(/right and in time: clean\./, { timeout: 25_000 });

  // The run, as the stage and This run had it: its walk, note value and tempo, and the notes right and in time.
  const [good, notes] = ((await page.locator('#drillsGood').textContent()) ?? '').split('/').map(Number);
  await expect(page.locator('#drillsMeter')).toHaveText(`120 bpm eighths ${notes} notes`);
  await expect(empty).toBeHidden();
  await expect(page.locator('#drillsHistoryRuns')).toHaveText('1');
  const table = page.locator('#drillsHistoryList');
  await expect(table.getByRole('columnheader')).toHaveText(['When', 'Exercise', 'Notes', 'Tempo', 'Right & in time']);
  const rows = table.getByRole('row');
  await expect(rows, 'the headings, the run, and its strip with its remark').toHaveCount(3);
  await expect(rows.nth(1).getByRole('cell')).toHaveText([/\d{1,2}:\d{2}/, '1 2 3 4 Two strings Reversed fret 5', 'eighths', '120 bpm', `${Math.round((good / notes) * 100)}%`]);
  await expect(rows.nth(1).locator('.run-score')).toHaveAttribute('title', `${good} of ${notes} notes right and in time`);
  await expect(rows.nth(1).locator('.shape-mark'), "the shape's drawing").toBeVisible();
  await expect(rows.nth(1).locator('.icon-reverse'), "and the Reverse switch's icon").toBeVisible();
  await expect(rows.nth(2).locator('.drill-strip li'), 'a tick for each note').toHaveCount(notes);
  await expect(rows.nth(2).locator('.drill-strip li:is(.tight, .close)'), 'each right and in time coloured so').toHaveCount(good);
  await expect(rows.nth(2), 'a clean run, played on the ladder in Drills').toHaveText('clean');
  await expect(rows.nth(2).locator('svg.check')).toBeVisible();

  // The Legend says what the ticks' colours mean, and sits on the heading's line at the right, on a small phone too.
  await page.locator('#drillsHistoryLegend').click();
  const key = page.locator('#drillsHistoryLegendPopover');
  await expect(key.locator('li')).toHaveText(['Within 30 ms', 'Within 60 ms', 'Early or late', 'Wrong note', 'Not heard']);
  await expect(key).toContainText('A run is clean with 90% of its notes right');
  await page.keyboard.press('Escape');
  for (const width of [1100, 320]) {
    await page.setViewportSize({ width, height: 800 });
    const place = await page.evaluate(() => {
      const box = (id: string) => document.getElementById(id)!.getBoundingClientRect();
      const [legend, heading, clear] = [box('drillsHistoryLegend'), box('drillsHistoryHeading'), box('drillsHistoryClear')];
      return { level: legend.top + legend.height / 2 - (heading.top + heading.height / 2), right: clear.right - legend.right };
    });
    expect(Math.abs(place.level), `the Legend level with the heading, ${width} px wide`).toBeLessThan(1);
    if (width === 320) expect(Math.abs(place.right), 'Export and Clear under it, the Legend at the right').toBeLessThan(1);
  }
  await page.setViewportSize({ width: 1280, height: 720 });

  // Kept across a reload.
  await page.reload();
  await expect(page.locator('#drillsHistoryRuns')).toHaveText('1');
  await expect(rows.nth(1).getByRole('cell').nth(1)).toHaveText('1 2 3 4 Two strings Reversed fret 5');

  // Clear deletes the runs, once asked, and leaves the ladder: one clean run in at 120 bpm.
  const ladderRow = page.locator('#drillsLadders button[aria-pressed="true"]');
  await expect(ladderRow).toHaveText('1 2 3 4 Two strings Reversed fret 5 eighths 120 bpm');
  await expect(page.locator('#drillsClean')).toHaveText('1 of 2 clean runs, then 124 bpm');
  let asked = '';
  page.once('dialog', (dialog) => {
    asked = dialog.message();
    void dialog.accept();
  });
  await page.locator('#drillsHistoryClear').click();
  await expect(empty).toHaveText('No runs yet.');
  await expect(page.locator('#drillsHistoryBody')).toBeHidden();
  await expect(page.locator('#drillsHistoryActions')).toBeHidden();
  await expect(page.locator('#drillsHistoryLegend')).toHaveCount(0);
  expect(asked).toContain('Delete all saved Drills runs');
  expect(asked).toContain('Your tempo ladders, your settings and your Chords and Rhythm history are kept');
  await page.reload();
  await expect(empty).toBeVisible();
  await expect(ladderRow).toHaveText('1 2 3 4 Two strings Reversed fret 5 eighths 120 bpm');
  await expect(page.locator('#drillsClean')).toHaveText('1 of 2 clean runs, then 124 bpm');
});
