import { test, expect } from './fixtures.ts';
import type { TimingPlan } from '../src/today/timing.types.ts';

declare global {
  interface Window {
    preparedWalk: { plan: TimingPlan; ids: number[] };
  }
}

test('today (dev only): the spider walk played clean climbs the ladder and adds to the grid; the plan moves on to Chords, played in its own view and counted there', async ({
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

  // The plan moves on by itself, to the next block after the one done (Tune, passed over, waits): Chords, in its own view.
  const upNext = spider.locator('#todayUpNext');
  await expect(upNext).toContainText('Moving on to Chords');
  await expect(upNext.locator('.move-on-count'), 'a countdown, from 5').toHaveText(/^[1-5]$/);
  await expect(upNext.locator('.move-on-count')).toHaveText(/^[1-3]$/, { timeout: 4_000 });
  const banner = page.locator('#todayBanner');
  await expect(banner, 'five seconds later').toContainText('Play a run in the Chords view.', { timeout: 8_000 });
  await app.start();
  const chord = await app.waitForChord();
  await app.strum(chord.frets);
  await expect.poll(async () => (await app.chord())?.id, { timeout: 3_000 }).not.toBe(chord.id);
  await app.start(); // stop: the run is kept
  await expect(banner).toContainText('Done.');
  await expect(page.locator('#todayBannerNext')).toContainText(/Moving on to (Rhythm|Lesson)/);
  await banner.getByRole('button', { name: 'Back to Today' }).click();
  await expect(page).toHaveURL(/#today$/);
  await expect(page.locator('#todayPlanTitle')).toContainText('2 of 4 done');
  await expect(page.locator('#todayUpNext'), 'back in Today, the plan stays').toBeHidden();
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

  // The tuner, from the plan: done there, the next block comes up, unless the player stays.
  await tune.getByRole('button', { name: 'Tune' }).click();
  await expect(page.locator('#tunerView')).toBeVisible();
  const banner = page.locator('#todayBanner');
  await banner.getByRole('button', { name: 'Done' }).click();
  await expect(page.locator('#todayBannerNext')).toContainText('Moving on to Spider walk');
  await banner.getByRole('button', { name: 'Stay here' }).click();
  await expect(page.locator('#todayBannerNext')).toBeHidden();
  await expect(page.locator('#tunerView')).toBeVisible();
  await banner.getByRole('button', { name: 'Back to Today' }).click();
  await expect(tune).toHaveClass(/done/);

  for (const kind of ['spider', 'chords']) await page.locator(`#todayBlocks li[data-kind="${kind}"]`).getByRole('button', { name: 'Skip' }).click();
  await expect(page.locator('#todayDone')).toBeHidden();
  await expect(page.locator('#contribStreak')).toHaveText('0 day streak');
  await page.locator('#todayBlocks > li').last().getByRole('button', { name: 'Skip' }).click();
  await expect(page.locator('#todayDone')).toBeVisible();
  await expect(page.locator('#contribTitle'), "the day's plan finished counts").toHaveText('1 contribution in the last year');
  await expect(page.locator('#contribStreak'), 'and starts a streak').toHaveText('1 day streak');
  await expect(page.locator('#contribStreak')).toHaveClass(/lit/);
});

test('today (dev only): the streak counts the days anything was practised, and a day off between two is forgiven', async ({ page }) => {
  // A Chords run three days ago, a lesson the day before yesterday; yesterday off.
  await page.addInitScript(() => {
    if (localStorage.getItem('helio:practice:v1')) return;
    const day = (ago: number) => {
      const date = new Date();
      date.setDate(date.getDate() - ago);
      return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
    };
    localStorage.setItem('helio:practice:v1', JSON.stringify({ [day(3)]: { counts: { chords: 1 }, seconds: 60 }, [day(2)]: { counts: { lesson: 1 }, seconds: 0 } }));
  });
  await page.goto('/#today');
  await expect(page.locator('#contribStreak')).toHaveText('2 day streak');
  await expect(page.locator('#contribStreak')).not.toHaveClass(/lit/);
  await expect(page.locator('#contribStreakNote')).toHaveText("Anything you play today adds to it. A day off won't break it.");

  // Every block skipped but the tuning, done last: with the plan done, back to Today by itself.
  const blocks = page.locator('#todayBlocks > li:not([data-kind="tune"])');
  for (let i = 0; i < (await blocks.count()); i++) await blocks.nth(i).getByRole('button', { name: 'Skip' }).click();
  await page.locator('#todayBlocks li[data-kind="tune"]').getByRole('button', { name: 'Tune' }).click();
  await page.locator('#todayBanner').getByRole('button', { name: 'Done' }).click();
  await expect(page.locator('#todayBannerNext')).toContainText('Plan done: back to Today');
  await expect(page.locator('#todayDone'), 'five seconds later').toBeVisible({ timeout: 8_000 });
  await expect(page.locator('#contribStreak')).toHaveText('3 day streak');
  await expect(page.locator('#contribStreak')).toHaveClass(/lit/);
  await expect(page.locator('#contribStreakNote')).toHaveText("Today counts. A day off won't break it.");
});
