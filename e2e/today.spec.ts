import { test, expect } from './fixtures.ts';
import type { TimingPlan } from '../src/today/timing.types.ts';

declare global {
  interface Window {
    preparedWalk: { plan: TimingPlan; ids: number[] };
  }
}

test('today (dev only): the spider walk played clean climbs the ladder and adds to the grid; Chords is played in its own view and counts there', async ({
  page,
  app,
}) => {
  // Each spider walk a clean run short of its first step up the ladder, at 120 bpm.
  await page.addInitScript(() => {
    const rung = { bpm: 120, clean: 1 };
    if (!localStorage.getItem('helio:ladder:v1')) localStorage.setItem('helio:ladder:v1', JSON.stringify({ 'spider:1234': rung, 'spider:1324': rung, 'spider:1423': rung }));
  });
  await page.goto('/#today');
  await expect(page.locator('#micBadge')).toHaveText('Listening');
  await page.locator('#viewBtn').click();
  await expect(page.locator('#tabToday')).toHaveText('Today');
  await page.keyboard.press('Escape');
  await expect(page.locator('#contribTitle')).toHaveText('0 contributions in the last year');
  await expect(page.locator('#todayBlocks > li'), 'no box learned: tune, the spider walk, chords, and rhythm or a lesson').toHaveCount(4);

  const spider = page.locator('#todayBlocks li[data-kind="spider"]');
  const pattern = (await spider.locator('h3').textContent())?.replace(/\D/g, '');
  await spider.getByRole('button', { name: 'Start' }).click();
  await expect(page.locator('#todayTempo')).toContainText('120 bpm · eighths · 48 notes');
  // On the neck: frets 6 to 8 are played on the way up and again on the way back, the second waiting behind the first.
  await expect(page.locator('#todayNeck .walk-dot')).toHaveCount(48);
  await expect(page.locator('#todayNeck .walk-dot.behind')).toHaveCount(18);
  await expect(page.locator('#todayNeck .walk-dot:not(.far)'), 'the first two strings stand out').toHaveCount(8);
  await expect(page.locator('#todayNeck .neck-cell.hand'), 'the low E, the first string played, is shaded: frets 4 to 10').toHaveCount(7);

  // The day's walk, each note synthesized first, picked on its own string, and damped as the next is picked.
  await page.evaluate(async (pattern) => {
    const { planRun } = await import('/src/today/timing.ts');
    const { spiderWalk } = await import('/src/today/exercises.ts');
    const plan = planRun(spiderWalk(5, pattern as '1234'), { bpm: 120, perBeat: 2 });
    const ids: number[] = [];
    for (const [i, note] of plan.notes.entries()) {
      const frets = [-1, -1, -1, -1, -1, -1];
      frets[note.string] = note.fret;
      ids.push(await window.fakeMic.prepare(frets, { until: plan.slot, strumMs: 0, pick: 0.4, length: 24000, seed: 80 + i }));
    }
    window.preparedWalk = { plan, ids };
  }, pattern);
  await page.keyboard.press('Space');
  await expect(page.locator('#todayNeck')).toHaveAttribute('data-downbeat', /\d/);
  await page.evaluate(() => {
    const { plan, ids } = window.preparedWalk;
    const downbeat = Number(document.getElementById('todayNeck')?.dataset.downbeat);
    const now = performance.now();
    plan.notes.forEach((note, i) => window.fakeMic.play(ids[i], (downbeat - now) / 1000 + note.at));
  });

  await expect(page.locator('#todaySay'), 'a clean run, the second in a row, climbs a step').toContainText(/clean\. Up to 124 bpm\./, { timeout: 25_000 });
  await expect(page.locator('#todayTempo')).toContainText('124 bpm');
  await expect(page.locator('#todayNeck .walk-dot.tight')).not.toHaveCount(0);
  await expect(page.locator('#todayNeck .walk-dot.far'), 'once the run is over, every note shows how it went').toHaveCount(0);
  await expect(page.locator('#todayNeck .neck-cell.hand')).toHaveCount(0);
  await expect(page.locator('#contribTitle')).toHaveText('1 contribution in the last year');
  await spider.getByRole('button', { name: 'Done' }).click();
  await expect(spider).toHaveClass(/done/);
  await expect(page.locator('#todayPlanTitle')).toContainText('1 of 4 done');

  // Chords: played in its own view, a bar there with the goal and the way back; a run played does it.
  await page.locator('#todayBlocks li[data-kind="chords"]').getByRole('button', { name: 'Go to Chords' }).click();
  const banner = page.locator('#todayBanner');
  await expect(banner).toContainText('Play a run in the Chords view.');
  await app.start();
  const chord = await app.waitForChord();
  await app.strum(chord.frets);
  await expect.poll(async () => (await app.chord())?.id, { timeout: 3_000 }).not.toBe(chord.id);
  await app.start(); // stop: the run is kept
  await expect(banner).toContainText('Done.');
  await banner.getByRole('button', { name: 'Back to Today' }).click();
  await expect(page).toHaveURL(/#today$/);
  await expect(page.locator('#todayPlanTitle')).toContainText('2 of 4 done');
  await expect(page.locator('#contribTitle')).toHaveText('2 contributions in the last year');

  // The day is kept: after a reload, the same blocks are done, and today's square says what was.
  await page.reload();
  await expect(page.locator('#todayPlanTitle')).toContainText('2 of 4 done');
  await page.locator('#contribGrid .cell.today').hover();
  await expect(page.locator('#contribTip')).toContainText('2 contributions on');
  await expect(page.locator('#contribTip')).toContainText('1 exercise run, 1 Chords run');
});

test('today (dev only): a block skipped can be taken back, and the plan is done once every block is done or skipped', async ({ page }) => {
  await page.goto('/#today');
  await page.locator('#todayLength button', { hasText: '10 min' }).click();
  const times = await page.locator('#todayBlocks .block-time').allTextContents();
  expect(times.reduce((sum, t) => sum + parseInt(t), 0), 'minutes in the plan').toBe(10);

  const tune = page.locator('#todayBlocks li[data-kind="tune"]');
  await tune.getByRole('button', { name: 'Skip' }).click();
  await expect(tune).toHaveClass(/skipped/);
  await tune.getByRole('button', { name: 'Undo' }).click();
  await expect(tune).not.toHaveClass(/skipped/);

  // The tuner, from the plan: its bar leads back.
  await tune.getByRole('button', { name: 'Tune' }).click();
  await expect(page.locator('#tunerView')).toBeVisible();
  await page.locator('#todayBanner').getByRole('button', { name: 'Done' }).click();
  await page.locator('#todayBanner').getByRole('button', { name: 'Back to Today' }).click();
  await expect(tune).toHaveClass(/done/);

  for (const kind of ['spider', 'chords']) await page.locator(`#todayBlocks li[data-kind="${kind}"]`).getByRole('button', { name: 'Skip' }).click();
  await expect(page.locator('#todayDone')).toBeHidden();
  await page.locator('#todayBlocks > li').last().getByRole('button', { name: 'Skip' }).click();
  await expect(page.locator('#todayDone')).toBeVisible();
  await expect(page.locator('#contribTitle'), "the day's plan finished counts").toHaveText('1 contribution in the last year');
});
