import { test, expect } from './fixtures.ts';
import type { TimingPlan, TimingRecord } from '../src/today/timing.types.ts';

declare global {
  interface Window {
    preparedWalk: { plan: TimingPlan; ids: number[] };
  }
}

test('note timing (dev only): the spider walk in sixteenths at 100 bpm, every note on time, is timed and heard right', async ({ page }) => {
  await page.goto('/#timing');
  await expect(page.locator('#micBadge')).toHaveText('Listening');
  await page.locator('#viewBtn').click();
  await expect(page.locator('#tabTiming')).toHaveText('Note timing');
  await page.keyboard.press('Escape');

  await page.locator('#timingPerBeat button', { hasText: 'Sixteenths' }).click();
  for (let bpm = 60; bpm < 100; bpm += 4) await page.getByRole('button', { name: 'Faster' }).click();
  await expect(page.locator('#timingBpm')).toHaveText('100 bpm');

  // Each note synthesized first, picked on its own string, and damped as the next is picked.
  await page.evaluate(async () => {
    const { planRun } = await import('/src/today/timing.ts');
    const { spiderWalk } = await import('/src/today/exercises.ts');
    const plan = planRun(spiderWalk(1), { bpm: 100, perBeat: 4 });
    const ids: number[] = [];
    for (const [i, note] of plan.notes.entries()) {
      const frets = [-1, -1, -1, -1, -1, -1];
      frets[note.string] = note.fret;
      ids.push(await window.fakeMic.prepare(frets, { until: plan.slot, strumMs: 0, pick: 0.4, length: 24000, seed: 60 + i }));
    }
    window.preparedWalk = { plan, ids };
  });

  await page.locator('#timingStart').click();
  await expect(page.locator('#timingStrip')).toHaveAttribute('data-downbeat', /\d/);
  await page.evaluate(() => {
    const { plan, ids } = window.preparedWalk;
    const downbeat = Number(document.getElementById('timingStrip')?.dataset.downbeat);
    const now = performance.now();
    plan.notes.forEach((note, i) => window.fakeMic.play(ids[i], (downbeat - now) / 1000 + note.at));
  });

  const row = page.locator('#timingRuns tbody tr').first();
  await expect(row, 'the run is kept once it ends').toBeVisible({ timeout: 20_000 });
  const cells = await row.locator('td').allTextContents();
  const [right] = cells[2].split('/').map(Number);
  expect(right, 'notes heard right, of 48').toBeGreaterThanOrEqual(46);
  expect(parseInt(cells[4]), 'typical timing error, ms').toBeLessThan(20);
  await expect(page.locator('#timingStrip li.tight')).not.toHaveCount(0);

  // Copy as JSON: every note of the run, and every extra one heard.
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.getByRole('button', { name: 'Copy as JSON' }).click();
  await expect(page.getByRole('button', { name: 'Copied' })).toBeVisible();
  const [kept]: TimingRecord[] = JSON.parse(await page.evaluate(() => navigator.clipboard.readText()));
  expect(kept.notes).toHaveLength(48);
  expect(kept.extras).toHaveLength(Number(cells[8]));
});
