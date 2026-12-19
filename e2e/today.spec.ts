import { test, expect } from './fixtures.ts';
import type { TimingPlan } from '../src/today/timing.types.ts';

declare global {
  interface Window {
    preparedWalk: { plan: TimingPlan; ids: number[] };
  }
}

test('today: the Drills block plays the spider walk in Drills, climbing the ladder and adding to the grid; the plan moves on to Chords, played in its own view and counted there', async ({
  page,
  app,
}) => {
  // Each spider walk a clean run short of its first step up the ladder, at 120 bpm; Drills left on a pattern of its own, in quarters from fret 1.
  await page.addInitScript(() => {
    const rung = { bpm: 120, clean: 1 };
    if (!localStorage.getItem('helio:ladder:v1')) localStorage.setItem('helio:ladder:v1', JSON.stringify({ 'spider:1234': rung, 'spider:1324': rung, 'spider:1423': rung }));
    if (!localStorage.getItem('helio:drills:v1'))
      localStorage.setItem(
        'helio:drills:v1',
        JSON.stringify({ pattern: '2413.0123m', fret: 1, notes: 'quarters', ladder: true, bpm: 60, advanced: false, orders: ['2413'] }),
      );
  });
  await page.goto('/#today');
  await expect(page.locator('#micBadge')).toHaveText('Listening');
  await page.locator('#viewBtn').click();
  await expect(page.locator('#tabToday')).toHaveText('Today');
  await page.keyboard.press('Escape');
  await expect(page.locator('#activityTitle')).toHaveText('0 activities in the last year');
  await expect(page.locator('#todayBlocks > li'), 'no box learned: tune, drills, chords, and rhythm').toHaveCount(4);

  // Drills: the spider walk, in the day's finger order from fret 5, in the Drills view with the bar over it.
  const spider = page.locator('#todayBlocks li[data-kind="spider"]');
  await expect(spider.locator('h3')).toHaveText('Drills');
  const pattern = (await spider.locator('p').textContent())?.match(/fingers ([\d ]+) from/)?.[1].replace(/ /g, '') ?? '';
  expect(pattern).toMatch(/^1\d{3}$/);
  await spider.getByRole('button', { name: 'Go to Drills' }).click();
  await expect(page).toHaveURL(/#drills$/);
  const banner = page.locator('#todayBanner');
  await expect(banner).toContainText('Drills');
  await expect(page.locator('#drillsPattern button[aria-pressed="true"]'), "the whole pattern is Today's: on one string, plain").toHaveText([...pattern].join(' '));
  await expect(page.locator('#drillsWhere')).toHaveText(`Spider walk ${[...pattern].join(' ')} from fret 5`);
  await expect(page.locator('#drillsFret')).toHaveText('Fret 5');
  await expect(page.locator('#drillsNotes'), "Today's walk is in eighths").toHaveText('Eighths');
  await expect(page.locator('#drillsTempo')).toHaveText('120 bpm');
  // On the strip: every note but the high e's is played on the way up and again, on the same fret, on the way back.
  const tab = await page.locator('#drillsTab .tab-note').evaluateAll((notes) => notes.map((note) => note.getAttribute('title')));
  expect(tab).toHaveLength(44);
  expect(tab.slice(24), 'the way back: the B to the low E, each string as on the way up').toEqual([16, 12, 8, 4, 0].flatMap((group) => tab.slice(group, group + 4)));
  // On the neck: the same, the second note at each place waiting behind the first.
  await expect(page.locator('#drillsNeck .walk-dot')).toHaveCount(44);
  await expect(page.locator('#drillsNeck .walk-dot.behind')).toHaveCount(20);
  await expect(page.locator('#drillsNeck .walk-dot:not(.far)'), 'the first two strings stand out').toHaveCount(8);
  // Shaded: the first group's places, the low E from fret 5 to 8, each numbered by when it's played.
  await expect(page.locator('#drillsNeck .neck-cell.hand')).toHaveCount(4);
  await expect(page.locator('#drillsNeck .neck-cell.hand .walk-dot:not(.behind)')).toHaveText(['1', '2', '3', '4'].map((finger) => String(pattern.indexOf(finger) + 1)));

  // The day's walk, each note synthesized first, picked on its own string, and damped as the next is picked.
  await page.evaluate(async (pattern) => {
    const { planRun } = await import('/src/today/timing.ts');
    const { simplePattern, spiderWalk } = await import('/src/today/exercises.ts');
    const plan = planRun(spiderWalk(5, simplePattern(pattern as '1234')), { bpm: 120, perBeat: 2 });
    const ids: number[] = [];
    for (const [i, note] of plan.notes.entries()) {
      const frets = [-1, -1, -1, -1, -1, -1];
      frets[note.string] = note.fret;
      ids.push(await window.fakeMic.prepare(frets, { until: plan.slot, strumMs: 0, pick: 0.4, length: 24000, seed: 80 + i }));
    }
    window.preparedWalk = { plan, ids };
  }, pattern);
  await page.keyboard.press('Space');
  await expect(page.locator('#drillsNeck')).toHaveAttribute('data-downbeat', /\d/);
  await page.evaluate(() => {
    const { plan, ids } = window.preparedWalk;
    const downbeat = Number(document.getElementById('drillsNeck')?.dataset.downbeat);
    const now = performance.now();
    plan.notes.forEach((note, i) => window.fakeMic.play(ids[i], (downbeat - now) / 1000 + note.at));
  });

  await expect(page.locator('#drillsSay'), 'a clean run, the second in a row, climbs a step').toContainText(/clean\. Up to 124 bpm\./, { timeout: 25_000 });
  await expect(page.locator('#drillsTempo')).toHaveText('124 bpm');
  await expect(page.locator('#drillsHistoryList .run-more'), "kept in Drills' History, as played in Today").toHaveText(/in Today/);
  await expect(banner, 'one run, before its time is up, does not finish the block').toContainText('of 9:00');
  await banner.getByRole('button', { name: 'Done' }).click();
  await expect(banner).toContainText('Done.');

  // The plan moves on by itself, to the next block after the one done (Tune, passed over, waits): Chords, in its own view.
  const upNext = page.locator('#todayBannerNext');
  await expect(upNext).toContainText('Moving on to Chords');
  await expect(upNext.locator('.countdown-count'), 'a countdown, from 5').toHaveText(/^[1-5]$/);
  await expect(upNext.locator('.countdown-count')).toHaveText(/^[1-3]$/, { timeout: 4_000 });
  await expect(banner, 'five seconds later').toContainText('Play a run in the Chords view.', { timeout: 8_000 });
  await app.start();
  const chord = await app.waitForChord();
  await app.strum(chord.frets);
  await expect.poll(async () => (await app.chord())?.id, { timeout: 3_000 }).not.toBe(chord.id);
  await app.start(); // stop: the run is kept
  await expect(banner).toContainText('Done.');
  await expect(page.locator('#todayBannerNext')).toContainText('Moving on to Rhythm');
  await banner.getByRole('button', { name: 'Back to Today' }).click();
  await expect(page).toHaveURL(/#today$/);
  await expect(page.locator('#todayPlanTitle')).toContainText('2 of 4 done');
  await expect(page.locator('#todayUpNext'), 'back in Today, the plan stays').toBeHidden();
  await expect(page.locator('#activityTitle')).toHaveText('2 activities in the last year');

  // The day is kept: after a reload, the same blocks are done, and today's square says what was.
  await page.reload();
  await expect(page.locator('#todayPlanTitle')).toContainText('2 of 4 done');
  await page.locator('#activityGrid .cell.today').hover();
  await expect(page.locator('#activityTip')).toContainText('2 activities on');
  await expect(page.locator('#activityTip')).toContainText('1 exercise run 1 Chords run');
});

test("today: a scale played in Drills doesn't finish the Drills block, the spider walk's; a walk there does, once the block's time is up", async ({ page }) => {
  // Both off the ladder at 160 bpm, so a run played to the end with nothing heard is over in seconds.
  await page.addInitScript(() => {
    if (!localStorage.getItem('helio:drills:v1'))
      localStorage.setItem('helio:drills:v1', JSON.stringify({ spider: { bpm: 160 }, scale: { box: 1, pattern: 'straight', key: 'G', notes: 'sixteenths', bpm: 160 }, ladder: false }));
  });
  await page.goto('/#today');
  await expect(page.locator('#micBadge')).toHaveText('Listening');
  await page.locator('#todayBlocks li[data-kind="spider"]').getByRole('button', { name: 'Go to Drills' }).click();
  await expect(page).toHaveURL(/#drills$/);
  const banner = page.locator('#todayBanner');
  const runs = page.locator('#drillsRuns');
  await expect(page.locator('#drillsWhere'), "Today's walk on the stage").toHaveText(/^Spider walk /);

  // The block's time up: the page's clock an hour on.
  await page.evaluate(() => {
    const now = Date.now.bind(Date);
    Date.now = () => now() + 3_600_000;
  });
  await expect(banner.locator('.block-time')).toContainText(/^6\d:\d{2} of /);

  // A scale, played to the end: the block is still to do.
  const box = page.locator('#drillsBox').getByRole('button', { name: /^Box 1,/ });
  await box.click();
  await expect(page.locator('#drillsWhere')).toHaveText('Scale G major box 1 up and back down');
  await expect(box, 'a click leaves no focus on the button, so Space is the run’s').not.toBeFocused();
  await page.keyboard.press('Space');
  await expect(page.locator('#drillsWhere'), 'under way').toHaveText(/Count-in|Note/);
  await expect(runs).toHaveText('1', { timeout: 15_000 });
  await expect(banner.getByRole('button', { name: 'Done' }), 'the block still to do').toBeVisible();
  await expect(banner).not.toContainText('Done.');

  // The walk, played to the end: done.
  const order = page.locator('#drillsPattern [aria-pressed="true"]');
  await order.click();
  await expect(page.locator('#drillsWhere')).toHaveText(/^Spider walk /);
  await expect(order).not.toBeFocused();
  await page.keyboard.press('Space');
  await expect(page.locator('#drillsWhere'), 'under way').toHaveText(/Count-in|Note/);
  await expect(runs).toHaveText('2', { timeout: 15_000 });
  await expect(banner).toContainText('Done.');
});

test('today: a walk up the neck, played in Drills, finishes the Drills block too, once its time is up', async ({ page }) => {
  // Off the ladder at 160 bpm, so a run played to the end with nothing heard is over in seconds.
  await page.addInitScript(() => {
    if (!localStorage.getItem('helio:drills:v1')) localStorage.setItem('helio:drills:v1', JSON.stringify({ spider: { bpm: 160 }, ladder: false }));
  });
  await page.goto('/#today');
  await expect(page.locator('#micBadge')).toHaveText('Listening');
  await page.locator('#todayBlocks li[data-kind="spider"]').getByRole('button', { name: 'Go to Drills' }).click();
  await expect(page).toHaveURL(/#drills$/);
  const banner = page.locator('#todayBanner');
  await page.evaluate(() => {
    const now = Date.now.bind(Date);
    Date.now = () => now() + 3_600_000;
  });
  await expect(banner.locator('.block-time')).toContainText(/^6\d:\d{2} of /);

  // From fret 8, twice across: 48 notes.
  const upTheNeck = page.locator('#drillsWalk').getByRole('button', { name: 'Up the neck' });
  await upTheNeck.click();
  for (let i = 0; i < 3; i++) await page.locator('#drillsFretUp').click();
  await expect(page.locator('#drillsWhere')).toHaveText(/^Spider walk \d \d \d \d up the neck from fret 8$/);
  await expect(page.locator('#drillsMeter')).toHaveText('160 bpm eighths 48 notes');
  await expect(page.locator('#drillsFretUp')).not.toBeFocused();
  await page.keyboard.press('Space');
  await expect(page.locator('#drillsWhere'), 'under way').toHaveText(/Count-in|Note/);
  await expect(page.locator('#drillsRuns')).toHaveText('1', { timeout: 15_000 });
  await expect(banner).toContainText('Done.');
});

test('today: the scale block in threes is played in triplets, a group of three to a click; in another pattern, in eighths', async ({ page }) => {
  // Box 1 learned: with one box the pattern turns each day. 19 December 2026 is a threes day, the 20th a fours day.
  await page.addInitScript(() => localStorage.setItem('helio:learn:scale-boxes:v1', JSON.stringify({ clean: { 1: 3 } })));
  await page.clock.setFixedTime(new Date(2026, 11, 19, 10));
  await page.goto('/#today');
  const scale = page.locator('#todayBlocks li[data-kind="scale"]');
  await expect(scale.locator('h3')).toHaveText('Box 1, in threes');
  await scale.getByRole('button', { name: 'Start', exact: true }).click();
  await expect(page.locator('#todayTempo')).toHaveText('60 bpm Triplets 90 notes');
  await expect(page.locator('#todaySay'), 'the line before a run names the notes to a click').toHaveText('4 clicks count you in, then play three notes to each click.');
  // Three notes to a click: 15 groups of three up and 15 down. Its ladder key is unit-tested.

  await page.clock.setFixedTime(new Date(2026, 11, 20, 10));
  await page.reload();
  await expect(scale.locator('h3')).toHaveText('Box 1, in fours');
  await scale.getByRole('button', { name: 'Start', exact: true }).click();
  await expect(page.locator('#todayTempo')).toHaveText('60 bpm Eighths 112 notes');
  await expect(page.locator('#todaySay')).toHaveText('4 clicks count you in, then play two notes to each click.');
});

test('today: a block skipped can be taken back, and the plan is done once every block is done or skipped', async ({ page }) => {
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
  await expect(page.locator('#todayBannerNext')).toContainText('Moving on to Drills');
  await banner.getByRole('button', { name: 'Stay here' }).click();
  await expect(page.locator('#todayBannerNext')).toBeHidden();
  await expect(page.locator('#tunerView')).toBeVisible();
  await banner.getByRole('button', { name: 'Back to Today' }).click();
  await expect(tune).toHaveClass(/done/);

  for (const kind of ['spider', 'chords']) await page.locator(`#todayBlocks li[data-kind="${kind}"]`).getByRole('button', { name: 'Skip' }).click();
  await expect(page.locator('#todayDone')).toBeHidden();
  await expect(page.locator('#activityStreak')).toHaveText('0 day streak');
  await page.locator('#todayBlocks > li').last().getByRole('button', { name: 'Skip' }).click();
  await expect(page.locator('#todayDone')).toBeVisible();
  await expect(page.locator('#activityTitle'), "the day's plan finished counts").toHaveText('1 activity in the last year');
  await expect(page.locator('#activityStreak'), 'and starts a streak').toHaveText('1 day streak');
  await expect(page.locator('#activityStreak')).toHaveClass(/lit/);
});

test('today: a block done sets off confetti, gone in a few seconds; a block skipped, or with reduced motion asked for, none', async ({ page }) => {
  await page.goto('/#today');
  const confetti = page.locator('canvas.confetti');
  const tune = page.locator('#todayBlocks li[data-kind="tune"]');
  const banner = page.locator('#todayBanner');

  await page.locator('#todayBlocks li[data-kind="spider"]').getByRole('button', { name: 'Skip' }).click();
  expect(await confetti.count(), 'none for a block skipped').toBe(0); // not waited for: a burst lasts seconds

  await tune.getByRole('button', { name: 'Tune' }).click();
  await banner.getByRole('button', { name: 'Done' }).click();
  await expect(confetti).toHaveCount(1);
  await expect(confetti, 'gone in a few seconds').toHaveCount(0, { timeout: 5_000 });

  // Done again, after taking it back, with reduced motion asked for.
  await banner.getByRole('button', { name: 'Stay here' }).click();
  await banner.getByRole('button', { name: 'Back to Today' }).click();
  await tune.getByRole('button', { name: 'Undo' }).click();
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await tune.getByRole('button', { name: 'Tune' }).click();
  await banner.getByRole('button', { name: 'Done' }).click();
  await expect(banner).toContainText('Done.');
  expect(await confetti.count(), 'none with reduced motion').toBe(0);
});

test('today: the streak counts the days anything was practised, and a day off between two is forgiven', async ({ page }) => {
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
  await expect(page.locator('#activityStreak')).toHaveText('2 day streak');
  await expect(page.locator('#activityStreak')).not.toHaveClass(/lit/);
  await expect(page.locator('#activityStreakNote')).toHaveText("Anything you play today adds to it. A day off won't break it.");

  // Every block skipped but the tuning, done last: with the plan done, back to Today by itself.
  const blocks = page.locator('#todayBlocks > li:not([data-kind="tune"])');
  for (let i = 0; i < (await blocks.count()); i++) await blocks.nth(i).getByRole('button', { name: 'Skip' }).click();
  await page.locator('#todayBlocks li[data-kind="tune"]').getByRole('button', { name: 'Tune' }).click();
  await page.locator('#todayBanner').getByRole('button', { name: 'Done' }).click();
  await expect(page.locator('#todayBannerNext')).toContainText('Plan done: back to Today');
  await expect(page.locator('#todayDone'), 'five seconds later').toBeVisible({ timeout: 8_000 });
  await expect(page.locator('#activityStreak')).toHaveText('3 day streak');
  await expect(page.locator('#activityStreak')).toHaveClass(/lit/);
  await expect(page.locator('#activityStreakNote')).toHaveText("Today counts. A day off won't break it.");
});
