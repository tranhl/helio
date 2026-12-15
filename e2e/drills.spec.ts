import { test, expect, choose } from './fixtures.ts';
import type { Locator, Page } from '@playwright/test';
import type { BoxNumber } from '../src/learn/scale/scale.types.ts';
import type { ScalePattern } from '../src/today/today.types.ts';
import type { TimingPlan } from '../src/today/timing.types.ts';

declare global {
  interface Window {
    preparedWalk: { plan: TimingPlan; ids: number[] };
  }
}

/**
 * The note in the box on the stage's tab, as the player sees it: its title, the note whose middle is the box's, on the tab's line; none while the
 * tab slides between notes, or with no box, once a run is over.
 */
const boxed = (page: Page) =>
  page.evaluate(() => {
    const middle = (el: Element) => {
      const box = el.getBoundingClientRect();
      return { x: box.left + box.width / 2, y: box.top + box.height / 2 };
    };
    const box = document.querySelector('#drillsTab .tab-box');
    if (!box?.checkVisibility()) return '';
    const [at, line] = [middle(box), middle(document.querySelector('#drillsTab .tab-line')!)];
    if (Math.abs(at.x - line.x) >= 1) return 'the box off the line';
    const note = [...document.querySelectorAll('#drillsTab .tab-note')].find((each) => Math.abs(middle(each).x - at.x) < 1 && Math.abs(middle(each).y - at.y) < 1);
    return note?.getAttribute('title') ?? '';
  });

/**
 * The stage's tab watched for `count` frames: in how many the strip stood still and a note sat in the box; the most the box was off the line,
 * and the box's copy of the notes off the notes it stands for, px; in how many the line showed where the box is (the box gone, see-through or
 * off it); the longest slide, s; and whether any note's look changed.
 */
const watchTab = (page: Page, count: number) =>
  page.evaluate(
    (count) =>
      new Promise<{ frames: number; still: number; boxed: number; off: number; copy: number; bare: number; slide: number; relit: boolean }>((resolve) => {
        const middle = (el: Element) => {
          const box = el.getBoundingClientRect();
          return { x: box.left + box.width / 2, y: box.top + box.height / 2 };
        };
        const line = document.querySelector('#drillsTab .tab-line')!.getBoundingClientRect();
        const track = document.querySelector('#drillsTab .tab-track')!;
        const box = document.querySelector('#drillsTab .tab-box')!;
        const notes = [...document.querySelectorAll('#drillsTab .tab-note')];
        const copies = [...box.querySelectorAll('span')];
        const looks = () => notes.map((note) => note.className).join(' ');
        const before = looks();
        const seen = { frames: 0, still: 0, boxed: 0, off: 0, copy: 0, bare: 0, slide: 0, relit: false };
        let last = NaN;
        const frame = () => {
          const x = track.getBoundingClientRect().left;
          if (x === last) seen.still++;
          last = x;
          const rect = box.getBoundingClientRect();
          const at = middle(box);
          seen.off = Math.max(seen.off, Math.abs(at.x - (line.left + line.width / 2)));
          const opaque = getComputedStyle(box).backgroundColor.match(/[\d.]+/g)!.length === 3;
          if (!box.checkVisibility({ opacityProperty: true }) || !opaque || rect.left > line.left || rect.right < line.right) seen.bare++;
          for (const [i, note] of notes.entries()) {
            const [real, copy] = [note.getBoundingClientRect(), copies[i].getBoundingClientRect()];
            if (real.right > rect.left && real.left < rect.right) seen.copy = Math.max(seen.copy, Math.abs(real.left - copy.left), Math.abs(real.top - copy.top));
          }
          if (notes.some((note) => Math.abs(middle(note).x - at.x) < 1 && Math.abs(middle(note).y - at.y) < 1)) seen.boxed++;
          seen.relit ||= looks() !== before;
          seen.slide = Math.max(seen.slide, parseFloat(getComputedStyle(track).transitionDuration));
          if (++seen.frames < count) requestAnimationFrame(frame);
          else resolve(seen);
        };
        requestAnimationFrame(frame);
      }),
    count,
  );

test('drills: the spider walk in the order and from the fret picked climbs its own rung; from fret 5, the one Today climbs', async ({ page }) => {
  await page.addInitScript(() => {
    if (!localStorage.getItem('helio:ladder:v1'))
      localStorage.setItem('helio:ladder:v1', JSON.stringify({ 'spider:1324': { bpm: 88, clean: 0 }, 'spider:1423@1': { bpm: 120, clean: 1 } }));
  });
  await page.goto('/#drills');
  await expect(page.locator('#micBadge')).toHaveText('Listening');
  const pattern = page.locator('#drillsPattern');
  const fret = page.locator('#drillsFret');
  const lower = page.locator('#drillsFretDown');
  const higher = page.locator('#drillsFretUp');

  // From fret 5 in eighths, each order is on the rung Today's spider walk climbs.
  await expect(fret, 'where Drills starts').toHaveText('Fret 5');
  await choose(page.locator('#drillsNotes'), 'Eighths');
  await pattern.getByRole('button', { name: '1 3 2 4' }).click();
  await expect(page.locator('#drillsTempo')).toContainText('88 bpm');

  // From fret 1, on a rung of its own, the open strings and the nut beside the walk; it goes no lower.
  await pattern.getByRole('button', { name: '1 4 2 3' }).click();
  // The neck follows the fret, so the shading stays where it was: nothing fades across it.
  const shades = await page.evaluate(async () => {
    const read = () => Array.from(document.querySelectorAll('#drillsNeck .neck-cell'), (cell) => getComputedStyle(cell).backgroundColor);
    const before = read();
    document.querySelector<HTMLElement>('#drillsFretDown')!.click();
    await new Promise(requestAnimationFrame);
    return { before, after: read() };
  });
  expect(shades.before.filter((shade) => shade !== 'rgba(0, 0, 0, 0)'), 'the places shaded').toHaveLength(4);
  expect(shades.after, 'the shading, right after the fret changes').toEqual(shades.before);
  await expect(fret).toHaveText('Fret 4');
  for (let i = 0; i < 3; i++) await lower.click();
  await expect(fret).toHaveText('Fret 1');
  await expect(lower).toBeDisabled();
  await expect(page.locator('#drillsTempo')).toHaveText('120 bpm');
  await expect(page.locator('#drillsNeck .neck-no').first()).toHaveText('0');
  // Each square says when it's played in its group of four: 1 4 2 3 reads 1 3 4 2 across the frets, on the A and the low E.
  await expect(page.locator('#drillsNeck .walk-dot:not(.far)')).toHaveText(['1', '3', '4', '2', '1', '3', '4', '2']);
  // The strip has them as tab, a fret a note in the order played: 1 4 2 3 from fret 1 is frets 1 4 2 3.
  expect((await page.locator('#drillsTab .tab-note').allTextContents()).slice(0, 8)).toEqual(['1', '4', '2', '3', '1', '4', '2', '3']);

  await page.evaluate(async () => {
    const { planRun } = await import('/src/today/timing.ts');
    const { simplePattern, spiderWalk } = await import('/src/today/exercises.ts');
    const plan = planRun(spiderWalk(1, simplePattern('1423')), { bpm: 120, perBeat: 2 });
    const ids: number[] = [];
    for (const [i, note] of plan.notes.entries()) {
      const frets = [-1, -1, -1, -1, -1, -1];
      frets[note.string] = note.fret;
      ids.push(await window.fakeMic.prepare(frets, { until: plan.slot, strumMs: 0, pick: 0.4, length: 24000, seed: 120 + i }));
    }
    window.preparedWalk = { plan, ids };
  });
  await page.keyboard.press('Space');
  await expect(pattern.getByRole('button', { name: '1 3 2 4' }), 'no picking another while a run is under way').toBeDisabled();
  await expect(higher, 'nor another fret').toBeDisabled();
  await expect(page.locator('#drillsLadders button').first(), 'nor a ladder').toBeDisabled();
  await expect(page.locator('#drillsNeck')).toHaveAttribute('data-downbeat', /\d/);
  await page.evaluate(() => {
    const { plan, ids } = window.preparedWalk;
    const downbeat = Number(document.getElementById('drillsNeck')?.dataset.downbeat);
    const now = performance.now();
    plan.notes.forEach((note, i) => window.fakeMic.play(ids[i], (downbeat - now) / 1000 + note.at));
  });
  await expect(page.locator('#drillsStart .countdown-count'), 'the count-in counts its clicks down on Start as they sound').toHaveText(/^[1-4]$/);
  await expect(page.locator('#drillsSay'), 'a clean run, the second in a row, climbs a step').toContainText(/clean\. Up to 124 bpm\./, { timeout: 25_000 });
  await expect(page.locator('#drillsTempo')).toContainText('124 bpm');
  await expect(page.locator('#drillsLadders button[aria-pressed="true"]')).toHaveText('1 4 2 3 fret 1 eighths 124 bpm');
  await expect(page.locator('#drillsTab .tab-note.tight')).not.toHaveCount(0);

  // The same order from fret 5 hasn't moved.
  for (let i = 0; i < 4; i++) await higher.click();
  await expect(fret).toHaveText('Fret 5');
  await expect(page.locator('#drillsTempo')).toContainText('60 bpm');
  await expect(page.locator('#drillsSay'), 'before a run, nothing is said under the neck').toHaveText('');
  await expect(page.locator('#drillsSay'), 'and the line takes no room there').toHaveClass(/sr-only/);
  await expect(page.locator('#drillsStart .countdown-count')).toHaveCount(0);

  // Fret 9 is the highest: its walk's highest note is at the 12th.
  for (let i = 0; i < 4; i++) await higher.click();
  await expect(fret).toHaveText('Fret 9');
  await expect(higher).toBeDisabled();

  // The picks are kept, and the run counts on Today's grid.
  await page.reload();
  await expect(pattern.getByRole('button', { name: '1 4 2 3' })).toHaveAttribute('aria-pressed', 'true');
  await expect(fret).toHaveText('Fret 9');
  await expect(page.locator('#drillsNotes')).toHaveText('Eighths');
  await page.goto('/#today');
  await expect(page.locator('#activityTitle')).toHaveText('1 activity in the last year');
});

test('drills: the tempo is set by hand; with the ladder off, runs are played at it and leave the ladder as it was', async ({ page }) => {
  await page.addInitScript(() => {
    if (!localStorage.getItem('helio:ladder:v1')) localStorage.setItem('helio:ladder:v1', JSON.stringify({ 'spider:1234': { bpm: 100, clean: 1 } }));
  });
  await page.goto('/#drills');
  await expect(page.locator('#micBadge')).toHaveText('Listening');
  const tempo = page.locator('#drillsTempo');
  const ladderOn = page.getByRole('switch', { name: 'Tempo ladder' });
  const onLadder = page.locator('#drillsTempoNote');
  const rung = page.locator('#drillsLadders button', { hasText: '1 2 3 4 Today fret 5 eighths' });
  await choose(page.locator('#drillsNotes'), 'Eighths');
  await expect(ladderOn).toBeChecked();
  await expect(tempo).toHaveText('100 bpm');
  await expect(onLadder, 'on the ladder, the tempo moves between runs').toBeVisible();
  await expect(onLadder).toHaveText('on the ladder');

  // Off the ladder, the tempo stays where the rung had it, and is set by hand; it's kept.
  await page.locator('#drillsView .drills-ladder label.switch').click();
  await expect(ladderOn).not.toBeChecked();
  await expect(tempo).toHaveText('100 bpm');
  await expect(onLadder, 'off it, nothing says so').toBeHidden();
  for (let i = 0; i < 5; i++) await page.locator('#drillsFaster').click();
  await expect(tempo).toHaveText('120 bpm');
  await expect(page.locator('#drillsClean'), 'no clean runs counted off the ladder').toHaveCount(0);
  await expect(page.locator('#drillsView .ladder-climb')).toHaveText('Runs are played at the tempo set, and leave the ladder as it is.');
  await page.reload();
  await expect(page.locator('#micBadge')).toHaveText('Listening');
  await expect(ladderOn).not.toBeChecked();
  await expect(tempo).toHaveText('120 bpm');

  await page.evaluate(async () => {
    const { planRun } = await import('/src/today/timing.ts');
    const { simplePattern, spiderWalk } = await import('/src/today/exercises.ts');
    const plan = planRun(spiderWalk(5, simplePattern('1234')), { bpm: 120, perBeat: 2 });
    const ids: number[] = [];
    for (const [i, note] of plan.notes.entries()) {
      const frets = [-1, -1, -1, -1, -1, -1];
      frets[note.string] = note.fret;
      ids.push(await window.fakeMic.prepare(frets, { until: plan.slot, strumMs: 0, pick: 0.4, length: 24000, seed: 200 + i }));
    }
    window.preparedWalk = { plan, ids };
  });
  await page.keyboard.press('Space');
  await expect(page.locator('#drillsFaster'), 'no setting the tempo while a run is under way').toBeDisabled();
  await expect(ladderOn).toBeDisabled();
  await expect(page.locator('#drillsNeck')).toHaveAttribute('data-downbeat', /\d/);
  await page.evaluate(() => {
    const { plan, ids } = window.preparedWalk;
    const downbeat = Number(document.getElementById('drillsNeck')?.dataset.downbeat);
    const now = performance.now();
    plan.notes.forEach((note, i) => window.fakeMic.play(ids[i], (downbeat - now) / 1000 + note.at));
  });
  const say = page.locator('#drillsSay');
  await expect(say, 'a clean run, played off the ladder').toContainText(/in time: clean\./, { timeout: 25_000 });
  await expect(say, 'says nothing of the ladder').not.toContainText('bpm');
  await expect(tempo).toHaveText('120 bpm');
  await expect(page.locator('#drillsRuns')).toHaveText('1');
  await expect(rung).toContainText('100 bpm');

  // Back on, the rung is as it was, one clean run in; a tempo set there starts its clean runs over.
  await page.locator('#drillsView .drills-ladder label.switch').click();
  await expect(tempo).toHaveText('100 bpm');
  await expect(page.locator('#drillsClean')).toHaveText('1 of 2 clean runs, then 104 bpm');
  await page.locator('#drillsSlower').click();
  await expect(tempo).toHaveText('96 bpm');
  await expect(page.locator('#drillsClean')).toHaveText('0 of 2 clean runs, then 100 bpm');
  await expect(rung).toContainText('96 bpm');
});

test("drills: a run that isn't clean leaves the tempo and counts on the rung below, and ends the clean runs counted; the second in a row drops a step", async ({ page }) => {
  // A ladder saved before runs that aren't clean were counted: a clean run in, at 156 bpm.
  await page.addInitScript(() => {
    if (!localStorage.getItem('helio:ladder:v1')) localStorage.setItem('helio:ladder:v1', JSON.stringify({ 'spider:1234': { bpm: 156, clean: 1 } }));
  });
  await page.goto('/#drills');
  await expect(page.locator('#micBadge')).toHaveText('Listening');
  await choose(page.locator('#drillsNotes'), 'Eighths');
  const tempo = page.locator('#drillsTempo');
  const say = page.locator('#drillsSay');
  const rungs = page.locator('#drillsRungs .rung');
  const kept = () => page.evaluate(() => JSON.parse(localStorage.getItem('helio:ladder:v1') ?? '{}')['spider:1234']);
  await expect(tempo).toHaveText('156 bpm');
  await expect(rungs).toHaveText(['160 bpm', '156 bpm', '152 bpm']);
  await expect(rungs.first().locator('.pip.on'), 'the clean run counted').toHaveCount(1);
  await expect(rungs.last().locator('.pip.on')).toHaveCount(0);
  await expect(page.locator('#drillsMessy')).toHaveText("0 of 2 runs that weren't clean, then 152 bpm");

  // Nothing played: a run that isn't clean. The tempo stays, the clean run is no longer counted, and a crossed square fills.
  await page.keyboard.press('Space');
  await expect(say).toContainText("0 of 44 right and in time: not clean yet. One more run that isn't clean and it's back to 152 bpm.", { timeout: 25_000 });
  await expect(tempo).toHaveText('156 bpm');
  await expect(rungs).toHaveText(['160 bpm', '156 bpm', '152 bpm']);
  await expect(rungs.first().locator('.pip.on')).toHaveCount(0);
  await expect(rungs.last().locator('.pip.miss.on')).toHaveCount(1);
  await expect(page.locator('#drillsClean')).toHaveText('0 of 2 clean runs, then 160 bpm');
  await expect(page.locator('#drillsMessy')).toHaveText("1 of 2 runs that weren't clean, then 152 bpm");
  expect(await kept()).toEqual({ bpm: 156, clean: 0, messy: 1 });

  // The second in a row: down a step, and both counts start over.
  await page.keyboard.press('Space');
  await expect(say).toContainText('0 of 44 right and in time: not clean yet. Back to 152 bpm.', { timeout: 25_000 });
  await expect(tempo).toHaveText('152 bpm');
  await expect(rungs).toHaveText(['156 bpm', '152 bpm', '148 bpm']);
  await expect(page.locator('#drillsRungs .pip.on')).toHaveCount(0);
  await expect(page.locator('#drillsMessy')).toHaveText("0 of 2 runs that weren't clean, then 148 bpm");
  expect(await kept()).toEqual({ bpm: 152, clean: 0, messy: 0 });
  await expect(page.locator('#drillsRuns')).toHaveText('2');
});

test('drills: the walk is played in the note value picked, quarters to start with, each climbing a rung of its own; eighths from fret 5 are the rung Today climbs', async ({
  page,
}) => {
  await page.addInitScript(() => {
    if (!localStorage.getItem('helio:ladder:v1'))
      localStorage.setItem('helio:ladder:v1', JSON.stringify({ 'spider:1234': { bpm: 100, clean: 0 }, 'spider:1234/quarters': { bpm: 152, clean: 1 } }));
  });
  await page.goto('/#drills');
  await expect(page.locator('#micBadge')).toHaveText('Listening');
  const notes = page.locator('#drillsNotes');
  const meter = page.locator('#drillsMeter');
  const tempo = page.locator('#drillsTempo');
  const ladders = page.locator('#drillsLadders button');

  // Quarters to start with, a rung of their own, listed beside the one in eighths and marked as the one picked.
  await expect(notes).toHaveText('Quarters');
  await expect(meter).toHaveText('152 bpm quarters 44 notes');
  await expect(tempo).toHaveText('152 bpm');
  await expect(ladders).toHaveText(['1 2 3 4 fret 5 quarters 152 bpm', '1 2 3 4 Today fret 5 eighths 100 bpm']);
  await expect(ladders.first()).toHaveAttribute('aria-pressed', 'true');
  await choose(notes, 'Eighths');
  await expect(meter).toHaveText('100 bpm eighths 44 notes');
  await choose(notes, 'Quarters');

  // A note to each click, played clean: a step up.
  await page.evaluate(async () => {
    const { planRun } = await import('/src/today/timing.ts');
    const { simplePattern, spiderWalk } = await import('/src/today/exercises.ts');
    const plan = planRun(spiderWalk(5, simplePattern('1234')), { bpm: 152, perBeat: 1 });
    const ids: number[] = [];
    for (const [i, note] of plan.notes.entries()) {
      const frets = [-1, -1, -1, -1, -1, -1];
      frets[note.string] = note.fret;
      ids.push(await window.fakeMic.prepare(frets, { until: plan.slot, strumMs: 0, pick: 0.4, length: 24000, seed: 300 + i }));
    }
    window.preparedWalk = { plan, ids };
  });
  await page.keyboard.press('Space');
  await expect(notes, 'no picking another while a run is under way').toBeDisabled();
  await expect(page.locator('#drillsNeck')).toHaveAttribute('data-downbeat', /\d/);
  await page.evaluate(() => {
    const { plan, ids } = window.preparedWalk;
    const downbeat = Number(document.getElementById('drillsNeck')?.dataset.downbeat);
    const now = performance.now();
    plan.notes.forEach((note, i) => window.fakeMic.play(ids[i], (downbeat - now) / 1000 + note.at));
  });
  await expect(page.locator('#drillsSay'), 'a clean run in quarters, the second in a row').toContainText(/clean\. Up to 156 bpm\./, { timeout: 35_000 });
  await expect(tempo).toHaveText('156 bpm');

  // Eighths haven't moved; the note value picked is kept.
  await choose(notes, 'Eighths');
  await expect(tempo).toHaveText('100 bpm');
  await page.reload();
  await expect(page.locator('#micBadge')).toHaveText('Listening');
  await expect(notes).toHaveText('Eighths');
  await expect(tempo).toHaveText('100 bpm');
});

test('drills: under the stage, the ladders climbed and the one picked, marked; picking one plays it', async ({ page }) => {
  await page.goto('/#drills');
  const ladders = page.locator('#drillsLadders button');
  const picked = page.locator('#drillsLadders button[aria-pressed="true"]');
  const faster = page.locator('#drillsFaster');

  // Nothing climbed yet: the ladder picked.
  await expect(ladders).toHaveText(['1 2 3 4 fret 5 quarters 60 bpm']);
  await expect(picked).toHaveCount(1);

  // The ladder is drawn, not described: the rung picked between the one above, a square to fill for each clean run, and the one below, a crossed square for each that isn't.
  const rungs = page.locator('#drillsRungs .rung');
  await expect(rungs).toHaveText(['64 bpm', '60 bpm', '56 bpm']);
  await expect(rungs.nth(1)).toHaveClass(/now/);
  await expect(rungs.first().locator('.pip')).toHaveCount(2);
  await expect(rungs.first().locator('.pip.on')).toHaveCount(0);
  await expect(rungs.last().locator('.pip.miss')).toHaveCount(2);
  await expect(rungs.last().locator('.pip.on')).toHaveCount(0);
  await expect(rungs.last().locator('.pip .icon'), 'each crossed').toHaveCount(2);
  // In a card as wide as the stage, the rungs lie on their side: the one below at the left, yours in the middle, the one above at the right.
  const lefts = await rungs.evaluateAll((all) => all.map((rung) => Math.round(rung.getBoundingClientRect().left)));
  const tops = await rungs.evaluateAll((all) => all.map((rung) => Math.round(rung.getBoundingClientRect().top)));
  expect(new Set(tops).size, 'on one line').toBe(1);
  expect(lefts[2], 'the one below at the left').toBeLessThan(lefts[1]);
  expect(lefts[1], 'the one above at the right').toBeLessThan(lefts[0]);
  await expect(page.locator('#drillsView .drills-ladder .hint'), 'no sentences in the card').toHaveCount(0);

  // The i beside the card's name says what the ladder does; a click elsewhere closes it.
  const info = page.getByRole('button', { name: 'About the tempo ladder' });
  const about = page.locator('#drillsLadderInfoPopover');
  await expect(about).toBeHidden();
  await info.click();
  await expect(about).toHaveText(
    "Two clean runs in a row raise the tempo by 4 bpm. Two in a row that aren't clean lower it by 4. Each spider walk keeps a tempo of its own for its pattern, fret and note value, and each scale for its box, pattern, key and note value.",
  );
  await page.locator('#drillsLadderHeading').click();
  await expect(about).toBeHidden();

  // A tempo set on the ladder moves its rung: it stays listed, in its place, once another is picked.
  await faster.click();
  await expect(rungs).toHaveText(['68 bpm', '64 bpm', '60 bpm']);
  await page.locator('#drillsPattern').getByRole('button', { name: '1 4 2 3' }).click();
  await page.locator('#drillsFretDown').click();
  await choose(page.locator('#drillsNotes'), 'Sixteenths');
  await expect(ladders).toHaveText(['1 2 3 4 fret 5 quarters 64 bpm', '1 4 2 3 fret 4 sixteenths 60 bpm']);
  await expect(picked).toHaveText('1 4 2 3 fret 4 sixteenths 60 bpm');
  await faster.click();
  await faster.click();

  // Picking one plays it: its finger order, fret and note value, at its tempo.
  await ladders.first().click();
  await expect(page.locator('#drillsPattern button[aria-pressed="true"]')).toHaveText('1 2 3 4');
  await expect(page.locator('#drillsFret')).toHaveText('Fret 5');
  await expect(page.locator('#drillsNotes')).toHaveText('Quarters');
  await expect(page.locator('#drillsTempo')).toHaveText('64 bpm');
  await expect(picked).toHaveText('1 2 3 4 fret 5 quarters 64 bpm');
  await expect(ladders).toHaveText(['1 2 3 4 fret 5 quarters 64 bpm', '1 4 2 3 fret 4 sixteenths 68 bpm']);
});

test("drills: the pattern is the Spider walk panel's, beside the stage, Basic or Advanced; Advanced opens the pattern editor in it, and stays open; its shapes and squares change the walk on the stage, and back on Basic, a finger order button puts it back on one string", async ({
  page,
}) => {
  await page.goto('/#drills');
  await expect(page.locator('#micBadge')).toHaveText('Listening');
  const mode = page.locator('#drillsMode');
  const basic = mode.getByRole('button', { name: 'Basic' });
  const advanced = mode.getByRole('button', { name: 'Advanced' });
  const panel = page.locator('#drillsPatternPanel');
  const orders = page.locator('#drillsPattern');
  const shapes = page.locator('#drillsShape');
  const squares = page.locator('#drillsShapeNeck');
  const where = page.locator('#drillsWhere');
  const meter = page.locator('#drillsMeter');

  // Basic, as Drills always was: the finger order's three buttons. Advanced, the editor, the order picked in it.
  // The pattern is the first thing in the Spider walk panel, beside the stage; under the stage, the run's settings.
  const cards = page.locator('#drillsView .main-head > section[aria-label]');
  expect(await cards.evaluateAll((all) => all.map((card) => card.getAttribute('aria-label'))), 'the stage, then the run settings').toEqual(['Spider walk', 'Run settings']);
  await expect(page.locator('#drillsView .side-col > details').first().locator('.side-panel-body > .control').first(), "the Spider walk panel's first control").toContainText('Pattern');
  await expect(mode.getByRole('button')).toHaveText(['Basic', 'Advanced']);
  await expect(basic).toHaveAttribute('aria-pressed', 'true');
  await expect(panel).toHaveCount(0);
  await advanced.click();
  await expect(advanced).toHaveAttribute('aria-pressed', 'true');
  await expect(panel).toBeVisible();
  await expect(orders).toHaveCount(0);
  await expect(shapes.locator('[aria-pressed="true"]')).toHaveText('One string');
  await expect(page.locator('#drillsBack label'), 'the way back, in a word each').toHaveText(['Reverse', 'Mirror']);
  await expect(page.locator('#drillsMirror'), 'on one string, mirroring would only do what reversing does').toBeDisabled();
  await expect(panel.locator('.hint'), 'no sentences in the editor').toHaveCount(0);

  // Each shape is a walk of its own. As on one string, the group of four being played and the next stand out (the high e's row first),
  // and only the places of the one being played are shaded.
  for (const [shape, notes, first, two] of [
    ['Two strings', 36, ['2', '4', '1', '3'], ['2', '4', '1', '2', '3', '4', '1', '3']],
    ['Skip a string', 52, ['2', '4', '1', '3'], ['2', '4', '2', '4', '1', '3', '1', '3']],
    ['Diagonal', 52, ['4', '3', '2', '1'], ['4', '3', '4', '2', '3', '1', '2', '1']],
  ] as const) {
    await shapes.getByRole('button', { name: shape }).click();
    await expect(where).toHaveText(`Spider walk 1 2 3 4 ${shape.toLowerCase()} from fret 5`);
    await expect(meter).toHaveText(`60 bpm quarters ${notes} notes`);
    await expect(page.locator('#drillsNeck .walk-dot:not(.far)')).toHaveText(two);
    await expect(page.locator('#drillsNeck .neck-cell.hand')).toHaveCount(4);
    await expect(page.locator('#drillsNeck .neck-cell.hand .walk-dot:not(.behind)')).toHaveText(first);
  }
  await expect(page.locator('#drillsMirror'), 'across strings, the two differ').toBeEnabled();

  // An empty square shows the ghost of a dot, as one that can be tapped; a square with its dot, none.
  const ghost = (name: string) => squares.getByRole('button', { name }).evaluate((square) => getComputedStyle(square, '::before').content !== 'none');
  expect(await ghost('Index finger, fret 5, three up, empty'), 'an empty square').toBe(true);
  expect(await ghost('Index finger, fret 5, lowest string, played first'), 'a square with its dot').toBe(false);

  // A tap on an empty square moves a finger there, the lowest string kept at the bottom; a tap on a dot does nothing.
  await squares.getByRole('button', { name: 'Index finger, fret 5, three up, empty' }).click();
  await expect(squares.getByRole('button', { name: 'Index finger, fret 5, two up, played first' })).toBeDisabled();
  await expect(squares.getByRole('button', { name: 'Middle finger, fret 6, lowest string, played second' })).toBeDisabled();
  await expect(where).toHaveText('Spider walk 1 2 3 4 custom shape from fret 5');
  await expect(shapes.locator('[aria-pressed="true"]')).toHaveCount(0);
  await page.reload();
  await expect(advanced, 'kept open').toHaveAttribute('aria-pressed', 'true');
  await expect(where).toHaveText('Spider walk 1 2 3 4 custom shape from fret 5');

  // Back on Basic, the pattern stays, said quietly by the finger order, none of whose buttons is pressed; one picked plays it on one string, nothing changed on the way back.
  await basic.click();
  await expect(panel).toHaveCount(0);
  await expect(where).toHaveText('Spider walk 1 2 3 4 custom shape from fret 5');
  await expect(page.locator('#drillsPatternLabel')).toHaveText('Finger order custom pattern');
  await expect(orders.locator('[aria-pressed="true"]')).toHaveCount(0);
  await orders.getByRole('button', { name: '1 3 2 4' }).click();
  await expect(page.locator('#drillsPatternLabel')).toHaveText('Finger order');
  await expect(where).toHaveText('Spider walk 1 3 2 4 from fret 5');
  await expect(meter).toHaveText('60 bpm quarters 44 notes');
  await page.reload();
  await expect(basic, 'kept on Basic').toHaveAttribute('aria-pressed', 'true');
  await advanced.click();
  await expect(shapes.locator('[aria-pressed="true"]')).toHaveText('One string');
  await expect(page.locator('#drillsOrder')).toHaveText('1 3 2 4');
});

test('drills: an order of your own, tapped on the dots after Custom…, is played and kept in the list; its X removes it', async ({ page }) => {
  await page.goto('/#drills');
  await expect(page.locator('#micBadge')).toHaveText('Listening');
  await page.locator('#drillsMode').getByRole('button', { name: 'Advanced' }).click();
  await page.locator('#drillsShape').getByRole('button', { name: 'Two strings' }).click();
  const order = page.locator('#drillsOrder');
  const list = page.locator('#drillsOrderList');
  const picks = list.locator('.dropdown-pick');
  const squares = page.locator('#drillsShapeNeck');
  const hint = page.locator('#drillsShapeHint');
  const where = page.locator('#drillsWhere');
  const common = ['1 2 3 4', '1 2 4 3', '1 3 2 4', '1 3 4 2', '1 4 2 3', '1 4 3 2', '4 3 2 1'];

  // The list: the common orders, then Custom…; from the keyboard, the arrows move through it and Escape closes it.
  await expect(order).toHaveText('1 2 3 4');
  await order.click();
  await expect(list).toBeVisible();
  await expect(picks).toHaveText([...common, 'Custom…']);
  await expect(picks.first()).toHaveAttribute('aria-pressed', 'true');
  await expect(picks.first(), 'the order played has the focus').toBeFocused();
  await page.keyboard.press('ArrowDown');
  await expect(picks.nth(1)).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(list).toBeHidden();
  await expect(order).toBeFocused();

  // Custom…: the dots empty, and are tapped in the order played; the walk waits for the whole order.
  await order.click();
  await picks.last().click();
  await expect(list).toBeHidden();
  await expect(order).toHaveText('Custom…');
  await expect(squares.locator('.walk-dot.pending')).toHaveCount(4);
  await expect(hint).toHaveText('Step 1 of 3: tap the finger you play first.');
  await expect(squares.getByRole('button', { name: 'Index finger, fret 5, next string, empty' }), 'an empty square does nothing').toBeDisabled();
  await squares.getByRole('button', { name: 'Middle finger, fret 6, next string' }).click();
  await expect(hint).toHaveText('Step 2 of 3: tap the finger you play second.');
  await expect(where).toHaveText('Spider walk 1 2 3 4 two strings from fret 5');
  await squares.getByRole('button', { name: 'Pinky finger, fret 8, next string' }).click();
  await expect(hint).toHaveText('Step 3 of 3: tap the finger you play third.');
  await squares.getByRole('button', { name: 'Index finger, fret 5, lowest string' }).click();
  await expect(hint, 'the fourth fills itself in, and the steps go').toHaveCount(0);
  await expect(order).toHaveText('2 4 1 3');
  await expect(squares.locator('.walk-dot')).toHaveText(['1', '2', '3', '4']);
  await expect(where).toHaveText('Spider walk 2 4 1 3 two strings from fret 5');

  // Kept in the list, after the common orders. Escape, or another picked from the list, stops an order being entered.
  await order.click();
  await expect(picks).toHaveText([...common, '2 4 1 3', 'Custom…']);
  await picks.last().click();
  await squares.getByRole('button', { name: 'Ring finger, fret 7, lowest string' }).click();
  await page.keyboard.press('Escape');
  await expect(squares.locator('.walk-dot.pending')).toHaveCount(0);
  await expect(order).toHaveText('2 4 1 3');
  await order.click();
  await picks.last().click();
  await squares.getByRole('button', { name: 'Ring finger, fret 7, lowest string' }).click();
  await order.click();
  await picks.filter({ hasText: '1 4 2 3' }).click();
  await expect(squares.locator('.walk-dot.pending')).toHaveCount(0);
  await expect(order).toHaveText('1 4 2 3');
  await page.reload();
  await order.click();
  await expect(picks, 'kept between visits').toHaveText([...common, '2 4 1 3', 'Custom…']);
  await picks.filter({ hasText: '2 4 1 3' }).click();
  await expect(order).toHaveText('2 4 1 3');

  // Its X removes it, the list left open; the walk played in it goes back to 1 2 3 4.
  await order.click();
  await list.getByRole('button', { name: 'Remove 2 4 1 3' }).click();
  await expect(picks).toHaveText([...common, 'Custom…']);
  await expect(list).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(order).toHaveText('1 2 3 4');
  await expect(where).toHaveText('Spider walk 1 2 3 4 two strings from fret 5');
});

test('drills: reversed or mirrored, the way back up changes; a walk across strings climbs a ladder of its own, listed to pick', async ({ page }) => {
  await page.addInitScript(() => {
    if (!localStorage.getItem('helio:ladder:v1'))
      localStorage.setItem('helio:ladder:v1', JSON.stringify({ 'spider:1234': { bpm: 100, clean: 0 }, 'spider:1234.0101r': { bpm: 120, clean: 1 } }));
  });
  await page.goto('/#drills');
  await expect(page.locator('#micBadge')).toHaveText('Listening');
  await page.locator('#drillsMode').getByRole('button', { name: 'Advanced' }).click();
  await choose(page.locator('#drillsNotes'), 'Eighths');
  const reverse = page.locator('label.switch', { has: page.locator('#drillsReverse') });
  const mirror = page.locator('label.switch', { has: page.locator('#drillsMirror') });
  const where = page.locator('#drillsWhere');
  const tempo = page.locator('#drillsTempo');
  const ladders = page.locator('#drillsLadders button');
  /** Every note of the walk on the strip, by its string and fret, in the order played. */
  const walk = async (named: string) => {
    await expect(where).toHaveText(`Spider walk 1 2 3 4 ${named}from fret 5`);
    return page.locator('#drillsTab .tab-note').evaluateAll((notes) => notes.map((note) => note.getAttribute('title') ?? ''));
  };
  /** Each place on the neck the walk plays, by its string and fret, in order and once each. */
  const places = async () => [...new Set(await page.locator('#drillsTab .tab-note').evaluateAll((notes) => notes.map((note) => note.getAttribute('title') ?? '')))].sort();

  // On one string, mirrored would be the same walk as reversed, so Mirror is off and can't be turned on. Plain is Today's ladder.
  const plain = await walk('');
  await expect(tempo).toHaveText('100 bpm');
  await expect(page.locator('#drillsMirror')).toBeDisabled();
  await reverse.click();
  expect(await walk('reversed ')).not.toEqual(plain);
  await expect(page.locator('#drillsMeter'), 'the high e played both ways at the turn').toHaveText('60 bpm eighths 48 notes');

  // Across strings, four walks.
  await page.locator('#drillsShape').getByRole('button', { name: 'Two strings' }).click();
  await expect(page.locator('#drillsMirror')).toBeEnabled();
  await mirror.click();
  const ways = [await walk('two strings reversed mirrored ')];
  await mirror.click();
  ways.push(await walk('two strings reversed '));
  const reversed = await places();
  await reverse.click();
  await mirror.click();
  ways.push(await walk('two strings mirrored '));
  const mirrored = await places();
  await mirror.click();
  ways.push(await walk('two strings '));
  expect(new Set(ways.map((way) => way.join())).size).toBe(4);
  // Each switch does what its name says. Reversed, each group is played backwards, so the walk stays on the plain walk's squares.
  // Mirrored, the shape is flipped, so the pinky and the middle finger come to the low E, where the plain walk has the index and the ring.
  const flat = await places();
  expect(flat, 'the plain walk has the low E at frets 5 and 7 alone').toEqual(expect.not.arrayContaining(['low E string, fret 6', 'low E string, fret 8']));
  expect(reversed, 'Reverse: the same squares').toEqual(flat);
  expect(mirrored, 'Mirror: the shape the other way up').toEqual(expect.arrayContaining(['low E string, fret 6', 'low E string, fret 8']));

  // Mirrored, then back on one string: the walk it plays there is the reversed one, so that is what's kept, with Mirror off.
  await mirror.click();
  await page.locator('#drillsShape').getByRole('button', { name: 'One string' }).click();
  await walk('reversed ');
  await expect(page.locator('#drillsReverse')).toBeChecked();
  await expect(page.locator('#drillsMirror')).not.toBeChecked();
  await expect(page.locator('#drillsMirror')).toBeDisabled();
  await reverse.click();
  await page.locator('#drillsShape').getByRole('button', { name: 'Two strings' }).click();
  await walk('two strings ');

  // Reversed, on its own ladder, a clean run short of a step: played back up as reversed, a step up.
  await reverse.click();
  await expect(tempo).toHaveText('120 bpm');
  await page.evaluate(async () => {
    const { planRun } = await import('/src/today/timing.ts');
    const { spiderWalk } = await import('/src/today/exercises.ts');
    const plan = planRun(spiderWalk(5, { order: '1234', strings: [0, 1, 0, 1], reverse: true, mirror: false, upTheNeck: false }), { bpm: 120, perBeat: 2 });
    const ids: number[] = [];
    for (const [i, note] of plan.notes.entries()) {
      const frets = [-1, -1, -1, -1, -1, -1];
      frets[note.string] = note.fret;
      ids.push(await window.fakeMic.prepare(frets, { until: plan.slot, strumMs: 0, pick: 0.4, length: 24000, seed: 400 + i }));
    }
    window.preparedWalk = { plan, ids };
  });
  await page.keyboard.press('Space');
  await expect(page.locator('#drillsShape button').first(), 'no changing the pattern while a run is under way').toBeDisabled();
  await expect(page.locator('#drillsReverse')).toBeDisabled();
  await expect(page.locator('#drillsNeck')).toHaveAttribute('data-downbeat', /\d/);
  await page.evaluate(() => {
    const { plan, ids } = window.preparedWalk;
    const downbeat = Number(document.getElementById('drillsNeck')?.dataset.downbeat);
    const now = performance.now();
    plan.notes.forEach((note, i) => window.fakeMic.play(ids[i], (downbeat - now) / 1000 + note.at));
  });
  await expect(page.locator('#drillsSay'), 'a clean run, the second in a row').toContainText(/clean\. Up to 124 bpm\./, { timeout: 25_000 });

  // Listed beside Today's, its shape drawn and named, and the way back said; picking one plays the whole of it.
  await expect(ladders).toHaveText(['1 2 3 4 Today fret 5 eighths 100 bpm', '1 2 3 4 Two strings Reversed fret 5 eighths 124 bpm']);
  await expect(ladders.nth(1).locator('.icon-reverse'), "the way back is marked with its switch's icon").toBeVisible();
  await expect(page.locator('label', { has: page.locator('#drillsReverse') }).locator('.icon-reverse')).toBeVisible();
  await expect(ladders.locator('.icon-mirror'), 'and nothing marks a way back that is not taken').toHaveCount(0);
  await expect(ladders.nth(1)).toHaveAttribute('aria-pressed', 'true');
  await ladders.first().click();
  await expect(page.locator('#drillsShape [aria-pressed="true"]')).toHaveText('One string');
  await expect(page.locator('#drillsReverse')).not.toBeChecked();
  await expect(tempo).toHaveText('100 bpm');
  await ladders.nth(1).click();
  await expect(page.locator('#drillsShape [aria-pressed="true"]')).toHaveText('Two strings');
  await expect(page.locator('#drillsReverse')).toBeChecked();
  await expect(page.locator('#drillsMirror')).not.toBeChecked();
  await expect(tempo).toHaveText('124 bpm');
});

test("drills: the way back up is the Spider walk panel's, after the pattern and before the fret, on Basic and Advanced; on Basic, Reverse alone, an order picked keeping it; reversed, a finger order climbs a ladder of its own, not Today's", async ({
  page,
}) => {
  await page.goto('/#drills');
  await expect(page.locator('#micBadge')).toHaveText('Listening');
  await choose(page.locator('#drillsNotes'), 'Eighths');
  const mode = page.locator('#drillsMode');
  const orders = page.locator('#drillsPattern');
  const back = page.locator('#drillsBack');
  const reverse = page.locator('label.switch', { has: page.locator('#drillsReverse') });
  const where = page.locator('#drillsWhere');
  const ladders = page.locator('#drillsLadders button');
  /** Where the panel's rows start, top to bottom: the pattern (the finger order, or the editor), the way back, the fret. */
  const tops = () =>
    page.evaluate(() =>
      ['#drillsPattern, #drillsPatternPanel', '#drillsBackLabel', '#drillsFretLabel'].map((selector) => document.querySelector(selector)!.getBoundingClientRect().top),
    );
  const inOrder = (at: number[]) => at.every((top, i) => i === 0 || top > at[i - 1]);

  // Basic: Reverse alone, since on one string Mirror plays what Reverse does; between the finger order and the fret.
  await expect(back.locator('label')).toHaveText(['Reverse']);
  await expect(page.locator('#drillsMirror')).toHaveCount(0);
  expect(inOrder(await tops()), 'the finger order, the way back, the fret').toBe(true);

  // Reversed, the order Basic plays: its button pressed, no custom pattern, the high e both ways.
  await reverse.click();
  await expect(where).toHaveText('Spider walk 1 2 3 4 reversed from fret 5');
  await expect(orders.locator('[aria-pressed="true"]')).toHaveText('1 2 3 4');
  await expect(page.locator('#drillsPatternNote')).toHaveCount(0);
  await expect(page.locator('#drillsMeter')).toHaveText('60 bpm eighths 48 notes');
  // A ladder of its own, from fret 5 in eighths as Today's are, but not Today's.
  await page.locator('#drillsFaster').click();
  await expect(ladders.filter({ has: page.locator('.icon-reverse') })).toHaveText('1 2 3 4 Reversed fret 5 eighths 64 bpm');
  expect(Object.keys(await page.evaluate(() => JSON.parse(localStorage.getItem('helio:ladder:v1') ?? '{}'))), 'its key').toEqual(['spider:1234r']);

  // Another order keeps Reverse.
  await orders.getByRole('button', { name: '1 3 2 4' }).click();
  await expect(page.locator('#drillsReverse')).toBeChecked();
  await expect(where).toHaveText('Spider walk 1 3 2 4 reversed from fret 5');

  // Advanced: the same row in the same place, after the editor, with Mirror, off where it plays what Reverse does.
  await mode.getByRole('button', { name: 'Advanced' }).click();
  await expect(back.locator('label')).toHaveText(['Reverse', 'Mirror']);
  await expect(page.locator('#drillsReverse')).toBeChecked();
  await expect(page.locator('#drillsMirror')).toBeDisabled();
  expect(inOrder(await tops()), 'the editor, the way back, the fret').toBe(true);
  await page.locator('#drillsShape').getByRole('button', { name: 'Two strings' }).click();
  await page.locator('label.switch', { has: page.locator('#drillsMirror') }).click();
  await expect(where).toHaveText('Spider walk 1 3 2 4 two strings reversed mirrored from fret 5');

  // Back on Basic, the pattern stays, a custom one; an order picked puts it on one string, Reverse as it was, Mirror gone with the shape.
  await mode.getByRole('button', { name: 'Basic' }).click();
  await expect(where).toHaveText('Spider walk 1 3 2 4 two strings reversed mirrored from fret 5');
  await expect(page.locator('#drillsPatternNote')).toHaveText('custom pattern');
  await expect(back.locator('label')).toHaveText(['Reverse']);
  await orders.getByRole('button', { name: '1 2 3 4' }).click();
  await expect(where).toHaveText('Spider walk 1 2 3 4 reversed from fret 5');
  await expect(page.locator('#drillsPatternNote')).toHaveCount(0);
  await expect(page.locator('#drillsTempo'), "its ladder's tempo").toHaveText('64 bpm');

  // Reverse off: the plain walk, Today's.
  await reverse.click();
  await expect(where).toHaveText('Spider walk 1 2 3 4 from fret 5');
  await expect(page.locator('#drillsLadders button[aria-pressed="true"]')).toHaveText('1 2 3 4 Today fret 5 eighths 60 bpm');
});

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
  await expect(fret).toHaveText('Fret 8');
  await expect(page.locator('#drillsMeter'), 'twice across').toHaveText('60 bpm eighths 48 notes');
  await expect(page.locator('#drillsFretUp')).toBeDisabled();
  await walk.getByRole('button', { name: 'In place' }).click();
  await page.locator('#drillsFretUp').click();
  await expect(fret).toHaveText('Fret 9');
  await upTheNeck.click();
  await expect(fret).toHaveText('Fret 8');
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

test('drills: a walk up the neck from fret 1 draws fret 0 to 13; on a phone the neck scrolls sideways inside the stage, never the page, and follows the hand through a preview and a run; History draws a run of 216 notes in its width', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.addInitScript(() => {
    if (localStorage.getItem('helio:drills:v1')) return;
    // The diagonal, reversed: the whole neck in 108 notes. In History, the longest walk there is: on one string from fret 1, 216 notes.
    localStorage.setItem('helio:drills:v1', JSON.stringify({ spider: { pattern: '1234.0123ru', fret: 1, notes: 'sixteenths', bpm: 160 }, ladder: false, advanced: true }));
    const offsets = Array.from({ length: 216 }, (_, i) => [0, 0.04, 0.08, null][i % 4]);
    const run = { kind: 'spider', pattern: '1234u', fret: 1, started: Date.now() - 60_000, seconds: 81, notes: 'eighths', bpm: 160, ladder: true, today: false, offsets, wrong: [6], extras: 0 };
    localStorage.setItem('helio:drill-runs:v1', JSON.stringify([run]));
  });
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/#drills');
  await expect(page.locator('#micBadge')).toHaveText('Listening');
  await expect(page.locator('#drillsWhere')).toHaveText('Spider walk 1 2 3 4 diagonal reversed up the neck from fret 1');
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

  // A run, played to the end with nothing heard: the same.
  await page.keyboard.press('Space');
  await expect(page.locator('#drillsStart')).toHaveText(/Stop/);
  const run = await followed(page, '#drillsStart.running');
  expect(run.frames, 'sampled through the run').toBeGreaterThan(30);
  expect(run.out, 'notes in view out of sight').toEqual([]);
  expect(run.scrolled, 'the neck moved on').toBeGreaterThan(100);
  expect(run.sideways, "the page doesn't scroll sideways").toBe(0);
});

test('drills: Preview steps the neck and the strip through the pattern, one note after the other, with no run; Stop, another pick or a run ends it', async ({ page }) => {
  await page.goto('/#drills');
  await expect(page.locator('#micBadge')).toHaveText('Listening');
  const preview = page.locator('#drillsPreview');
  const where = page.locator('#drillsWhere');
  const now = page.locator('#drillsNeck .walk-dot.now');
  /** The note the preview is on, as the stage's heading counts it, the square outlined on the neck, and the strip's note in its box (see boxed), read together. */
  const shown = () =>
    page.evaluate(() => {
      const middle = (el: Element) => {
        const box = el.getBoundingClientRect();
        return { x: box.left + box.width / 2, y: box.top + box.height / 2 };
      };
      const box = middle(document.querySelector('#drillsTab .tab-box')!);
      const boxed = [...document.querySelectorAll('#drillsTab .tab-note')].find((note) => Math.abs(middle(note).x - box.x) < 1 && Math.abs(middle(note).y - box.y) < 1);
      return {
        note: Number(/note\s(\d+)\sof/.exec(document.getElementById('drillsWhere')?.textContent ?? '')?.[1] ?? 0),
        title: document.querySelector('#drillsNeck .walk-dot.now')?.getAttribute('title') ?? '',
        line: boxed?.getAttribute('title') ?? '',
      };
    });
  /** The square outlined on the neck and the strip's note on its line name the same place. */
  const together = ({ title, line }: { title: string; line: string }) => expect(title.startsWith(`${line},`), `the neck's ${title}, the strip's ${line}`).toBe(true);
  // It's the stage's, at the right end of its foot and in line with Start, which stays in the middle. Neither panel has one.
  await expect(page.locator('#drillsView').getByRole('button', { name: 'Preview', exact: true }), 'one Preview').toHaveCount(1);
  await expect(page.locator('#drillsStage #drillsPreview')).toBeVisible();
  const [stage, start, button] = await Promise.all(['#drillsStage', '#drillsStart', '#drillsPreview'].map(async (id) => (await page.locator(id).boundingBox())!));
  expect([button.y, button.height], 'in line with Start, and as tall').toEqual([start.y, start.height]);
  expect(button.x, 'to the right of Start').toBeGreaterThan(start.x + start.width);
  expect(stage.x + stage.width - (button.x + button.width), "at the stage's right edge, its padding away").toBeLessThanOrEqual(24);
  expect(Math.abs(start.x + start.width / 2 - (stage.x + stage.width / 2)), 'Start in the middle').toBeLessThan(1);
  await expect(preview).toHaveText('Preview');
  await expect(preview).toHaveAttribute('aria-pressed', 'false');
  // Before a run, the first note is on the strip's line and outlined on the neck.
  expect(await shown()).toEqual({ note: 0, title: 'low E string, fret 5, finger 1, played 1 of 4', line: 'low E string, fret 5' });

  // It walks the notes in the order played: the low E's four, then on to the A string. The squares keep their numbers.
  await preview.click();
  await expect(preview).toHaveText('Stop');
  await expect(preview).toHaveAttribute('aria-pressed', 'true');
  await expect(where).toHaveText(/^Preview\snote\s\d+\sof\s44$/);
  await expect(now).toHaveCount(1);
  // The strip slides to each note before it comes up: read once one is in the box.
  let at = await shown();
  await expect.poll(async () => (at = await shown()).note > 4 && at.line !== '', { message: 'it moves on from the low E string', intervals: [40] }).toBe(true);
  const strings = ['low E', 'A', 'D', 'G', 'B', 'high e'];
  const finger = ((at.note - 1) % 4) + 1;
  expect(at.note, 'still on the way down').toBeLessThanOrEqual(24);
  expect(at.title).toBe(`${strings[Math.floor((at.note - 1) / 4)]} string, fret ${4 + finger}, finger ${finger}, played ${finger} of 4`);
  together(at);
  await expect(page.locator('#drillsNeck .neck-cell.hand'), 'the group being shown is shaded').toHaveCount(4);

  // Stop ends it where it is: the strip and the neck stay on the note it had reached, and nothing is counted.
  await preview.click();
  await expect(preview).toHaveText('Preview');
  await expect(where).toHaveText('Spider walk 1 2 3 4 from fret 5');
  const stopped = await shown();
  expect(stopped.line, 'not back at the start').not.toBe('low E string, fret 5');
  together(stopped);
  await page.waitForTimeout(300);
  expect(await shown(), 'and it stays there').toEqual(stopped);
  await expect(page.locator('#drillsRuns')).toHaveText('0');

  // Another pick ends it too, and it then shows the pattern picked, from its first note.
  await preview.click();
  await expect(now).toHaveCount(1);
  await page.locator('#drillsPattern').getByRole('button', { name: '1 3 2 4' }).click();
  await expect(preview).toHaveText('Preview');
  expect(await shown()).toEqual({ note: 0, title: 'low E string, fret 5, finger 1, played 1 of 4', line: 'low E string, fret 5' });
  await preview.click();
  let second = await shown();
  await expect.poll(async () => (second = await shown()).note, { intervals: [40] }).toBeGreaterThan(1);
  expect(second.note, 'still in the first group').toBeLessThanOrEqual(4);
  expect(second.title, 'in 1 3 2 4, the ring finger is played second').toBe(`low E string, fret ${[5, 7, 6, 8][second.note - 1]}, finger ${[1, 3, 2, 4][second.note - 1]}, played ${second.note} of 4`);

  // Left alone, it reaches the last note and ends. A note is shown for an eighth of a second, so it's watched closely.
  let furthest = 0;
  await expect
    .poll(
      async () => {
        furthest = Math.max(furthest, (await shown()).note);
        return (await preview.textContent())?.trim();
      },
      { intervals: [40], timeout: 12_000 },
    )
    .toBe('Preview');
  expect(furthest, 'the last note shown, of 44').toBeGreaterThanOrEqual(42);
  expect(await shown(), 'left on the last note, the low E back at fret 8').toEqual({ note: 0, title: 'low E string, fret 8, finger 4, played 4 of 4', line: 'low E string, fret 8' });
  await expect(page.locator('#drillsSay'), 'nothing was played, so nothing is said').toHaveText('');

  // A run ends a preview, and there is none during one.
  await preview.click();
  await expect(now).toHaveCount(1);
  await expect(preview, 'a click leaves no focus on the button, so Space is the run’s').not.toBeFocused();
  await page.keyboard.press('Space');
  await expect(preview).toBeDisabled();
  await expect(preview).toHaveText('Preview');
  await expect(where).toHaveText(/Count-in|Note/);
  await page.keyboard.press('Space');
  await expect(preview).toBeEnabled();
});

test('drills: the walk is written as tab under the neck, moving by its transform under a line that stands still; between runs it is moved by hand or by its map, and the neck and the line over it go with it', async ({
  page,
}) => {
  await page.addInitScript(() => {
    if (!localStorage.getItem('helio:drills:v1')) localStorage.setItem('helio:drills:v1', JSON.stringify({ spider: { pattern: '1234ru', fret: 5, notes: 'quarters', bpm: 60 }, ladder: false }));
  });
  await page.goto('/#drills');
  await expect(page.locator('#micBadge')).toHaveText('Listening');
  const pos = page.locator('#drillsPos');
  const map = page.locator('#drillsMap');
  const line = () => boxed(page);
  const neck = page.locator('#drillsNeck .walk-dot.now');
  /** How far the note the tab says is on its line is from the line, px. */
  const offLine = () =>
    page.evaluate(() => {
      const middle = (el: Element) => el.getBoundingClientRect().left + el.getBoundingClientRect().width / 2;
      const n = Number(/note (\d+) of/.exec(document.querySelector('#drillsTab .tab-view')!.getAttribute('aria-label')!)![1]);
      return Math.abs(middle(document.querySelectorAll('#drillsTab .tab-note')[n - 1]) - middle(document.querySelector('#drillsTab .tab-line')!));
    });

  // Before a run: the walk as tab, a note a fret number; the first on the line, in the box, its time across named over the neck with the fret the
  // walk turns to.
  await expect(page.locator('#drillsTab .tab-note')).toHaveCount(120);
  await expect(page.locator('#drillsTab .tab-note').first()).toHaveText('5');
  expect(await line()).toBe('low E string, fret 5');
  expect(await offLine(), 'on the line').toBeLessThan(1);
  await expect(pos).toHaveText('Down, frets 5 to 8 Next turn: fret 6');
  // The map: a mark a group, six to a time across, the one on the line standing out.
  await expect(map.locator('.map-mark')).toHaveCount(30);
  await expect(map.locator('.map-mark.now')).toHaveCount(1);
  await expect(map).toHaveAttribute('aria-valuetext', 'group 1 of 30, down, frets 5 to 8');

  // A mark pressed brings its group to the line: the third time across's first, down from fret 7. The neck goes with it.
  await map.locator('.map-pass').nth(2).locator('.map-mark').first().click();
  await expect.poll(line).toBe('low E string, fret 7');
  await expect(pos).toHaveText('Down, frets 7 to 10 Next turn: fret 8');
  await expect(neck).toHaveAttribute('title', /^low E string, fret 7, finger 1,/);
  // The whole walk stays on the neck, the group at the line and the next standing out: the low E and the A, frets 7 to 10 (the neck lists the A first, the high e on top).
  await expect(page.locator('#drillsNeck .walk-dot')).toHaveCount(120);
  expect(await page.locator('#drillsNeck .walk-dot:not(.far)').evaluateAll((dots) => dots.map((dot) => (dot as HTMLElement).title.split(', ').slice(0, 2).join(' ')))).toEqual(
    ['A string', 'low E string'].flatMap((string) => [7, 8, 9, 10].map((fret) => `${string} fret ${fret}`)),
  );
  await expect.poll(offLine, 'scrolled to the line').toBeLessThan(1);
  // From the keys: an arrow a group, Page Up and Page Down a time across, Home and End the ends.
  await expect(map).toBeFocused();
  await page.keyboard.press('ArrowRight');
  await expect.poll(line).toBe('A string, fret 7');
  await page.keyboard.press('PageUp');
  await expect(pos).toHaveText('Back, frets 8 to 11 Next turn: fret 9');
  await expect.poll(line, { message: 'back from the high e' }).toBe('high e string, fret 11');
  await page.keyboard.press('End');
  await expect(pos, 'the last time across: no turn to come').toHaveText('Down, frets 9 to 12');
  await expect.poll(line).toBe('high e string, fret 9');
  await page.keyboard.press('Home');
  // On its way back, the strip passes the notes between, and says nothing of them: the first note's said to be on the line all the way, the box
  // stays at its string, and no note changes its look as it passes.
  const passed = await page.evaluate(
    () =>
      new Promise<{ said: string[]; relit: boolean }>((resolve) => {
        const view = document.querySelector('#drillsTab .tab-view')!;
        const box = document.querySelector('#drillsTab .tab-box')!;
        const looks = () => Array.from(document.querySelectorAll('#drillsTab .tab-note'), (note) => note.className).join(' ');
        const before = looks();
        const said = new Set<string>();
        let relit = false;
        const frame = () => {
          said.add(`${/note \d+/.exec(view.getAttribute('aria-label')!)![0]}, the box at ${Math.round(box.getBoundingClientRect().top)}`);
          relit ||= looks() !== before;
          requestAnimationFrame(frame);
        };
        frame();
        view.addEventListener('scrollend', () => resolve({ said: [...said], relit }), { once: true });
        setTimeout(() => resolve({ said: [...said], relit }), 2000); // the scroll already over
      }),
  );
  expect(passed.said, 'the first note on the line all the way back, the box still').toHaveLength(1);
  expect(passed.said[0]).toMatch(/^note 1,/);
  expect(passed.relit, 'no note relit as it passes').toBe(false);
  await expect.poll(line, { message: 'back on the line, in the box' }).toBe('low E string, fret 5');

  // By hand: scrolled three notes and a bit along, it settles with the fourth note on the line, and the neck shows it. The box stays on the line,
  // the line never showing through it, and its copy of the notes is where the notes are, as the view scrolls.
  await page.locator('#drillsTab .tab-view').evaluate((view) => view.scrollBy({ left: 3.3 * parseFloat(getComputedStyle(view).getPropertyValue('--step')), behavior: 'instant' }));
  const settling = await watchTab(page, 30);
  expect([settling.bare, settling.relit], 'the line covered, no note relit').toEqual([0, false]);
  expect(settling.off, 'the box on the line').toBeLessThan(1);
  expect(settling.copy, "the box's copy on the notes").toBeLessThan(1);
  await expect.poll(line, { message: 'settled on the line, in the box' }).toBe('low E string, fret 8');
  await expect(neck).toHaveAttribute('title', /^low E string, fret 8, finger 4,/);

  // A preview moves the strip by its transform, the view not scrolled. It steps: it rests on each note, in the box on the line, then slides to the
  // next, half a note at most, the box going to the next note's string. The line never shows through the box, the box's copy of the notes stays
  // on the notes, and no note changes its look as it comes to the line or leaves it. With reduced motion asked for, it steps at once.
  const track = page.locator('#drillsTab .tab-track');
  expect(await track.evaluate((el) => getComputedStyle(el).transitionDuration), 'scrolled between runs, never slid').toBe('0s');
  await page.locator('#drillsPreview').click();
  await expect(page.locator('#drillsWhere')).toHaveText(/note ([1-9]\d) of 120/);
  const watched = await watchTab(page, 60);
  expect(watched.slide, 'slides').toBeGreaterThan(0);
  expect(watched.slide, "of half a preview's note at most").toBeLessThanOrEqual(0.06);
  expect(watched.off, 'the box on the line every frame').toBeLessThan(1);
  expect(watched.bare, 'the line never showing in the box').toBe(0);
  expect(watched.copy, "the box's copy on the notes every frame").toBeLessThan(1);
  expect(watched.still, 'resting on its notes').toBeGreaterThan(watched.frames / 4);
  expect(watched.boxed, 'a note in the box as it rests').toBeGreaterThan(watched.frames / 4);
  expect(watched.relit, 'no note changes its look').toBe(false);
  const moving = await page.locator('#drillsTab .tab-view').evaluate((view) => ({ scrolled: view.scrollLeft, transform: getComputedStyle(view.firstElementChild!).transform }));
  expect(moving.scrolled, 'the view not scrolled').toBe(0);
  expect(moving.transform, 'the track moved left').toMatch(/^matrix\(1, 0, 0, 1, -\d/);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  expect(await track.evaluate((el) => getComputedStyle(el).transitionDuration), 'stepping').toBe('0s');
  await expect.poll(offLine, 'the note on the line').toBeLessThan(1);
  await expect.poll(line, { message: 'in the box' }).not.toBe('');
});

test('drills: once a walk is over, its tab stops on the first note that went wrong, the neck counts each place, and the map is the way round it', async ({ page }) => {
  await page.addInitScript(() => {
    if (!localStorage.getItem('helio:drills:v1')) localStorage.setItem('helio:drills:v1', JSON.stringify({ spider: { pattern: '1234', fret: 5, notes: 'eighths', bpm: 120 }, ladder: false }));
  });
  await page.goto('/#drills');
  await expect(page.locator('#micBadge')).toHaveText('Listening');
  // The plain walk, 44 notes: the third (the low E's fret 7) played late, the seventh (the A's fret 7) not played.
  await page.evaluate(async () => {
    const { planRun } = await import('/src/today/timing.ts');
    const { spiderWalk } = await import('/src/today/exercises.ts');
    const plan = planRun(spiderWalk(5), { bpm: 120, perBeat: 2 });
    const ids: number[] = [];
    for (const [i, note] of plan.notes.entries()) {
      const frets = [-1, -1, -1, -1, -1, -1];
      frets[note.string] = note.fret;
      ids.push(await window.fakeMic.prepare(frets, { until: plan.slot, strumMs: 0, pick: 0.4, length: 24000, seed: 900 + i }));
    }
    window.preparedWalk = { plan, ids };
  });
  await page.keyboard.press('Space');
  await expect(page.locator('#drillsNeck')).toHaveAttribute('data-downbeat', /\d/);
  await page.evaluate(() => {
    const { plan, ids } = window.preparedWalk;
    const downbeat = Number(document.getElementById('drillsNeck')?.dataset.downbeat);
    const now = performance.now();
    plan.notes.forEach((note, i) => i !== 6 && window.fakeMic.play(ids[i], (downbeat - now) / 1000 + note.at + (i === 2 ? 0.09 : 0)));
  });
  await expect(page.locator('#drillsRuns')).toHaveText('1', { timeout: 25_000 });

  // The tab: no line, the A's fret 7 in the middle, ringed, past the late note before it.
  const picked = page.locator('#drillsTab .tab-note.sel');
  await expect(picked).toHaveAttribute('title', 'A string, fret 7');
  await expect(picked).toHaveClass(/missed/);
  expect(await boxed(page), 'nothing to play now').toBe('');
  await expect(page.locator('#drillsTab .tab-line')).toBeHidden();
  await expect(page.locator('#drillsTab .tab-box'), 'nor its box').toBeHidden();
  const offMiddle = () =>
    page.evaluate(() => {
      const [view, note] = ['#drillsTab .tab-view', '#drillsTab .tab-note.sel'].map((selector) => document.querySelector(selector)!.getBoundingClientRect());
      return Math.abs(note.left + note.width / 2 - (view.left + view.width / 2));
    });
  await expect.poll(offMiddle, 'in the middle').toBeLessThan(1);
  await expect(page.locator('#drillsPos'), "no line over the neck: the hand's place is the tab's to say").toHaveCount(0);

  // The neck: each of the walk's 24 places once, ticked where every note was right and in time; else how many weren't, tinted as the worst.
  const neck = page.locator('#drillsNeck .walk-dot');
  await expect(neck).toHaveCount(24);
  await expect(page.locator('#drillsNeck .walk-dot.ok')).toHaveCount(22);
  await expect(page.locator('#drillsNeck .walk-dot.ok .icon'), 'a tick each').toHaveCount(22);
  await expect(page.locator('#drillsNeck .walk-dot.missed')).toHaveAttribute('title', 'A string, fret 7, played twice, 1 not right and in time');
  await expect(page.locator('#drillsNeck .walk-dot.missed')).toHaveText('1');
  await expect(page.locator('#drillsNeck .walk-dot.late')).toHaveAttribute('title', 'low E string, fret 7, played twice, 1 not right and in time');
  await expect(page.locator('#drillsNeck [title="high e string, fret 5, played once, right and in time"]')).toHaveCount(1);

  // The map: each group as its worst note, the A's group on the line; a mark pressed brings its group to the middle.
  const marks = page.locator('#drillsMap .map-mark');
  await expect(marks.nth(0)).toHaveClass(/late/);
  await expect(marks.nth(1)).toHaveClass(/missed/);
  await expect(marks.nth(1)).toHaveClass(/now/);
  await expect(marks.nth(2)).toHaveClass(/tight|close/);
  await marks.nth(5).click();
  await expect(picked).toHaveAttribute('title', 'high e string, fret 5');
  await expect.poll(offMiddle, 'brought to the middle').toBeLessThan(1);
  await expect(neck, 'the neck keeps its count').toHaveCount(24);

  // This run writes the run as tab, a line a time across, each with how many of its notes were right and in time.
  const lines = page.locator('#drillsRunTab .run-tab-line');
  await expect(lines.locator('.run-tab-head')).toHaveText(['Down, frets 5 to 8 22 of 24', 'Back, frets 5 to 8 20 of 20']);
  await expect(page.locator('#drillsRunTab .run-note')).toHaveCount(44);
  await expect(lines.first().locator('.run-note').nth(6)).toHaveAttribute('title', 'A string, fret 7, not heard');
  await expect(lines.first().locator('.run-note').nth(6)).toHaveClass(/missed/);
  await expect(lines.first().locator('.run-note').nth(2)).toHaveClass(/late/);
  await expect(lines.first().locator('.run-tab-rule'), 'a rule between groups').toHaveCount(5);
  const columns = (line: number) => lines.nth(line).locator('.run-note').evaluateAll((notes) => notes.map((note) => Math.round(note.getBoundingClientRect().x + note.getBoundingClientRect().width / 2)));
  expect((await columns(1)).slice(0, 20), "the lines' notes a column apart, one over another").toEqual((await columns(0)).slice(0, 20));

  // On a phone, two lines a time across, the second on; the neck goes, the tab and the map saying how the run went.
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(lines.locator('.run-tab-head')).toHaveText(['Down, frets 5 to 8 10 of 12', 'Frets 5 to 8, on 12 of 12', 'Back, frets 5 to 8 12 of 12', 'Frets 5 to 8, on 8 of 8']);
  await expect(page.locator('#drillsNeck')).toBeHidden();
  await expect(page.locator('#drillsTab')).toBeVisible();
  await expect(page.locator('#drillsMap')).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), 'nothing sideways').toBe(0);
  await page.setViewportSize({ width: 1280, height: 720 });

  // Another pick starts the stage over: the line back, the first note on it, the neck the walk's notes again; This run's tab goes.
  await page.locator('#drillsPattern').getByRole('button', { name: '1 3 2 4' }).click();
  await expect(page.locator('#drillsRunTab')).toHaveCount(0);
  await expect(picked).toHaveCount(0);
  await expect.poll(() => boxed(page)).toBe('low E string, fret 5');
  await expect(page.locator('#drillsTab .tab-line')).toBeVisible();
  await expect(page.locator('#drillsTab .tab-box')).toBeVisible();
  await expect(page.locator('#drillsNeck .walk-dot'), 'the whole walk').toHaveCount(44);
  await expect(page.locator('#drillsNeck .walk-dot:not(.far)'), 'the first two groups standing out').toHaveCount(8);
});

test("drills: a place the walk plays three times piles its notes whole on the neck, which doesn't scroll up and down, on a desktop or a short phone", async ({ page }) => {
  await page.goto('/#drills');
  const wrap = page.locator('#drillsStage .neck-wrap');
  const scroll = () => wrap.evaluate((el) => el.scrollHeight - el.clientHeight);
  /**
   * A whole preview, watched frame by frame until its piles have slid back: the most the neck could
   * scroll up and down, the furthest a square passed its foot, and the deepest a note on the low E
   * sat behind the one in front.
   */
  const watchPreview = () =>
    page.evaluate(
      () =>
        new Promise<{ scroll: number; past: number; behind: number }>((resolve) => {
          const neck = document.querySelector('#drillsStage .neck-wrap')!;
          const button = document.getElementById('drillsPreview')!;
          const worst = { scroll: 0, past: -1000, behind: 0 };
          let over = 0; // when the preview ended
          button.click();
          const frame = (at: number) => {
            const foot = neck.getBoundingClientRect().bottom;
            const squares = [...neck.querySelectorAll<HTMLElement>('.walk-dot')];
            worst.scroll = Math.max(worst.scroll, neck.scrollHeight - neck.clientHeight);
            worst.past = Math.max(worst.past, ...squares.map((square) => square.getBoundingClientRect().bottom - foot));
            worst.behind = Math.min(worst.behind, ...squares.filter((square) => square.title.startsWith('low E')).map((square) => Number(square.style.getPropertyValue('--depth'))));
            if (button.getAttribute('aria-pressed') !== 'true') over ||= at;
            if (over && at - over > 300) resolve(worst);
            else requestAnimationFrame(frame);
          };
          requestAnimationFrame(frame);
        }),
    );

  // On a desktop, under the pattern's name at its longest, the diagonal reversed and mirrored comes back over the low E twice. That name
  // leaves the neck of a short phone a few px short before a run (an accepted limit), so there the walk up the neck from fret 7, reversed,
  // plays the low E's fret 9 three times across. Either way the notes played there sit two steps down from the one in front.
  for (const [what, width, height, pattern, fret, name] of [
    ['a desktop', 1280, 720, '1234.0123rm', 5, 'Spider walk 1 2 3 4 diagonal reversed mirrored from fret 5'],
    ['a short phone', 320, 568, '1234ru', 7, 'Spider walk 1 2 3 4 reversed up the neck from fret 7'],
  ] as const) {
    await page.setViewportSize({ width, height });
    await page.evaluate(([pattern, fret]) => localStorage.setItem('helio:drills:v1', JSON.stringify({ spider: { pattern, fret, notes: 'sixteenths', bpm: 60 }, ladder: false })), [pattern, fret] as const);
    await page.reload();
    await expect(page.locator('#micBadge')).toHaveText('Listening');
    await expect(page.locator('#drillsWhere')).toHaveText(name);
    expect(await scroll(), `on ${what}, before a run`).toBe(0);
    const worst = await watchPreview();
    expect(worst.behind, 'two notes behind the one in front, on the low E').toBe(-2);
    expect(worst.scroll, `on ${what}, through a preview`).toBe(0);
    expect(worst.past, `on ${what}, no square is cut off at the neck's foot`).toBeLessThanOrEqual(0.5);
  }
});

test("drills: the stage's line sets a walk's facts apart, the shape and each way back at its mark, and has the tempo under it when that doesn't fit beside it, the legend at the top right whatever its length; a ladder's row has a fact at each corner", async ({
  page,
}) => {
  await page.addInitScript(() => {
    if (!localStorage.getItem('helio:drills:v1'))
      localStorage.setItem('helio:drills:v1', JSON.stringify({ pattern: '1234.0123rm', fret: 5, notes: 'sixteenths', ladder: true, bpm: 60, advanced: false, orders: [] }));
  });
  await page.goto('/#drills');
  const where = page.locator('#drillsWhere');
  /** Where the top line's parts are: each fact of the walk's, the tempo and notes, and the legend. */
  const laidOut = () =>
    page.evaluate(() => {
      const box = (el: Element) => el.getBoundingClientRect();
      const where = document.getElementById('drillsWhere')!;
      const facts = [...where.children].map(box);
      const [meter, legend, top] = [box(document.getElementById('drillsMeter')!), box(document.getElementById('drillsLegend')!), box(document.querySelector('.drills-top')!)];
      const middle = (rect: DOMRect) => rect.top + rect.height / 2;
      return {
        tallest: Math.max(...facts.map((fact) => fact.height)), // a fact broken over two lines is twice a line tall
        whereBottom: box(where).bottom,
        factsEnd: Math.max(...facts.map((fact) => fact.right)) - top.left,
        whereMiddle: middle(box(where)),
        meter: { left: meter.left - top.left, top: meter.top, middle: middle(meter) },
        legend: { left: legend.left - top.left, right: top.right - legend.right, top: legend.top - top.top, level: middle(legend) - middle(facts[0]) },
      };
    });
  /** The legend at the line's top right, its middle level with the line's first fact. */
  const legendAtTopRight = (top: Awaited<ReturnType<typeof laidOut>>, when: string) => {
    expect(Math.abs(top.legend.right), `the legend at the end, ${when}`).toBeLessThan(1);
    expect(Math.abs(top.legend.top), `the legend at the top, ${when}`).toBeLessThan(1);
    expect(Math.abs(top.legend.level), `the legend level with the line's first fact, ${when}`).toBeLessThan(1);
  };

  // A walk across strings, reversed and mirrored: each fact whole, the shape's and the ways back's at their marks.
  await page.setViewportSize({ width: 1100, height: 900 });
  await expect(where).toHaveText('Spider walk 1 2 3 4 diagonal reversed mirrored from fret 5');
  await expect(where.locator('span', { hasText: 'diagonal' }).locator('.shape-mark'), "the shape's drawing before its name").toBeVisible();
  for (const way of ['reversed', 'mirrored']) await expect(where.locator('span', { hasText: way }).locator('svg'), `the icon before ${way}`).toBeVisible();

  // Too long to fit beside the tempo: the tempo and notes under its start, the legend still at the top right.
  let top = await laidOut();
  expect(top.tallest, 'each fact on one line').toBeLessThan(24);
  expect(top.meter.top, 'the tempo and notes under the line').toBeGreaterThanOrEqual(top.whereBottom);
  expect(top.meter.left, 'the tempo at the start').toBeLessThan(1);
  legendAtTopRight(top, 'beside a long line');

  // On a small phone the facts take the lines they need, none of them broken, beside the legend.
  await page.setViewportSize({ width: 320, height: 568 });
  top = await laidOut();
  expect(top.tallest, 'each fact on one line, on a small phone').toBeLessThan(24);
  expect(top.factsEnd, 'no fact under the legend, on a small phone').toBeLessThanOrEqual(top.legend.left);
  expect(top.meter.top, 'the tempo and notes under the facts').toBeGreaterThanOrEqual(top.whereBottom);
  legendAtTopRight(top, 'on a small phone');

  // Up the neck, said as a fact of its own, before the fret: the same.
  const walk = page.locator('#drillsWalk');
  await walk.getByRole('button', { name: 'Up the neck' }).click();
  await expect(where).toHaveText('Spider walk 1 2 3 4 diagonal reversed mirrored up the neck from fret 5');
  top = await laidOut();
  expect(top.tallest, 'each fact on one line, up the neck').toBeLessThan(24);
  expect(top.factsEnd, 'no fact under the legend, up the neck').toBeLessThanOrEqual(top.legend.left);
  legendAtTopRight(top, 'up the neck, on a small phone');
  await walk.getByRole('button', { name: 'In place' }).click();

  // The row of the ladder picked: the order over the fret at the left, the tempo over the note value at the right.
  await page.setViewportSize({ width: 1100, height: 900 });
  const row = page.locator('#drillsLadders button[aria-pressed="true"]');
  await expect(row).toHaveText('1 2 3 4 Diagonal Reversed Mirrored fret 5 sixteenths 60 bpm');
  const corners = await row.evaluate((button) => {
    /** Where a part's text is, which is narrower than the room the part has. */
    const box = (name: string) => {
      const text = document.createRange();
      text.selectNodeContents(button.querySelector(`.ladder-${name}`)!);
      return text.getBoundingClientRect();
    };
    const [order, fret, notes, bpm] = ['order', 'fret', 'notes', 'bpm'].map(box);
    return { left: fret.left - order.left, right: bpm.right - notes.right, under: fret.top - order.bottom, level: notes.top - fret.top, apart: notes.left - fret.right };
  });
  expect(Math.abs(corners.left), 'the fret under the order').toBeLessThan(1);
  expect(Math.abs(corners.right), 'the note value under the tempo').toBeLessThan(1);
  expect(corners.under, 'the fret on the second line').toBeGreaterThanOrEqual(0);
  expect(Math.abs(corners.level), 'the note value on the fret’s line').toBeLessThan(1);
  expect(corners.apart, 'the fret and the note value at the row’s two ends').toBeGreaterThan(60);

  // The plain walk fits: one line, the tempo and notes level with it, at the right with the legend.
  await page.locator('#drillsPattern').getByRole('button', { name: '1 2 3 4' }).click();
  await expect(where, 'an order picked keeps Reverse').toHaveText('Spider walk 1 2 3 4 reversed from fret 5');
  await page.locator('label.switch', { has: page.locator('#drillsReverse') }).click();
  await expect(where).toHaveText('Spider walk 1 2 3 4 from fret 5');
  top = await laidOut();
  expect(Math.abs(top.meter.middle - top.whereMiddle), 'the tempo level with the walk').toBeLessThan(8);
  expect(top.meter.left, 'the tempo after the walk').toBeGreaterThan(top.factsEnd);
  legendAtTopRight(top, 'beside the plain walk');
});

test('drills: the Legend on the neck’s card opens what its notes and colours mean, and a click elsewhere closes it', async ({ page }) => {
  await page.goto('/#drills');
  const legend = page.locator('#drillsStage #drillsLegend');
  const key = page.locator('#drillsLegendPopover');
  await expect(key, 'hidden until the button is pressed').toBeHidden();
  await legend.click();
  await expect(key.locator('.legend-label'), "the stage's three parts and the colours, each named").toHaveText(['Neck', 'Tab', 'Map', 'Timing']);
  // Each item a swatch, a digit on those drawn with one, then what it means.
  await expect(key.getByRole('list', { name: 'Neck' }).locator('li')).toHaveText([
    '1Order in its group of four',
    '1Play now',
    'Under your fingers',
    '1Other groups',
    'Once a run is over: every note there right and in time',
    "2Or how many weren't, coloured as the worst",
  ]);
  await expect(key.locator('.key-swatch.ok .icon'), 'the tick drawn as on the neck').toHaveCount(1);
  await expect(key.getByRole('list', { name: 'Tab' }).locator('li')).toHaveText(['5Fret, on its string', '5The note to play, in the box on the line']);
  // The tab's swatches are drawn as its marks are, but laid out in the list, each before its words, not placed as the stage's own.
  const inLine = await key
    .getByRole('list', { name: 'Tab' })
    .locator('li')
    .evaluateAll((items) =>
      items.map((li) => {
        const words = document.createRange();
        words.selectNodeContents(li.lastChild!);
        return li.querySelector('.key-swatch')!.getBoundingClientRect().right < words.getBoundingClientRect().left;
      }),
    );
  expect(inLine, 'each swatch before its words').toEqual([true, true]);
  await expect(key.getByRole('list', { name: 'Map' }).locator('li')).toHaveText(['A group of four, coloured once played', 'The group on the line']);
  await expect(key.getByRole('list', { name: 'Timing' }).locator('li')).toHaveText(['Within 30 ms', 'Within 60 ms', 'Early or late', 'Wrong note', 'Not heard']);
  await expect(key).toContainText('A run is clean with 90% of its notes right');
  await page.locator('#drillsLadderHeading').click();
  await expect(key).toBeHidden();
  await expect(legend).toHaveAttribute('aria-expanded', 'false');
});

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

/**
 * Plays a scale box into the microphone, as a run of it on the stage: each note synthesized
 * first, picked on its own string and damped as the next is picked; then Space starts the run,
 * and each note is played on its beat, but note `late`, 90 ms after it, and note `skipped`, not at all.
 */
async function playScale(
  page: Page,
  scale: { box: BoxNumber; pattern: ScalePattern; key: string; bpm: number },
  seed: number,
  { late = -1, skipped = -1 }: { late?: number; skipped?: number } = {},
) {
  await page.evaluate(
    async ({ box, pattern, key, bpm, seed }) => {
      const { planRun } = await import('/src/today/timing.ts');
      const { scaleRun } = await import('/src/today/exercises.ts');
      const { KEYS } = await import('/src/learn/scale/scale.ts');
      const plan = planRun(scaleRun(box, pattern, KEYS.find((k) => k.name === key)), { bpm, perBeat: 2 });
      const ids: number[] = [];
      for (const [i, note] of plan.notes.entries()) {
        const frets = [-1, -1, -1, -1, -1, -1];
        frets[note.string] = note.fret;
        ids.push(await window.fakeMic.prepare(frets, { until: plan.slot, strumMs: 0, pick: 0.4, length: 24000, seed: seed + i }));
      }
      window.preparedWalk = { plan, ids };
    },
    { ...scale, seed },
  );
  await page.keyboard.press('Space');
  await expect(page.locator('#drillsNeck')).toHaveAttribute('data-downbeat', /\d/);
  await page.evaluate(
    ({ late, skipped }) => {
      const { plan, ids } = window.preparedWalk;
      const downbeat = Number(document.getElementById('drillsNeck')?.dataset.downbeat);
      const now = performance.now();
      plan.notes.forEach((note, i) => i !== skipped && window.fakeMic.play(ids[i], (downbeat - now) / 1000 + note.at + (i === late ? 0.09 : 0)));
    },
    { late, skipped },
  );
}

/** How a button is drawn: filled, as the pick of the exercise on the stage is, or outlined, as an idle panel's is. */
const drawn = (button: Locator) =>
  button.evaluate((el) => {
    const style = getComputedStyle(el);
    return style.backgroundColor === 'rgba(0, 0, 0, 0)' ? (style.boxShadow.includes('inset') || style.borderColor === style.color ? 'outlined' : 'plain') : 'filled';
  });

test('drills: picking a box puts the scale on the stage, drawn on the neck as the walk is, each square numbered by its place in the scale; its panel says so, and the Spider walk panel says what it would play, its picks outlined', async ({
  page,
}) => {
  await page.goto('/#drills');
  const spider = page.locator('#drillsSpiderState');
  const scale = page.locator('#drillsScaleState');
  const where = page.locator('#drillsWhere');
  await expect(spider, 'the walk on the stage to start with').toHaveText('On the stage');
  await expect(scale, 'the scale idle, saying what it would play').toHaveText('Box 1 up and back down');
  await expect(page.locator('#drillsBox .seg-label'), 'every box open, none locked behind a lesson').toHaveText(['1', '2', '3', '4', '5']);
  await expect(page.locator('#drillsBox .seg-note'), "each with its frets under it: G's go up the neck from box 1").toHaveText(['2–5', '4–8', '7–10', '9–13', '11–15']);
  // The key and the pattern, a list each, side by side, and the boxes under them; a list's label, and the walk's fret's, over it, not beside it.
  const at = Object.fromEntries(
    await page
      .locator('#drillsKeyLabel, #drillsKey, #drillsScalePatternLabel, #drillsScalePattern, #drillsBox, #drillsFretLabel, .stepper:has(#drillsFret)')
      .evaluateAll((all) => all.map((el) => [el.id || 'fret', el.getBoundingClientRect().toJSON() as DOMRect] as const)),
  );
  expect(at.drillsScalePattern.top, 'the pattern beside the key').toBe(at.drillsKey.top);
  expect(at.drillsScalePattern.left, 'at its right').toBeGreaterThan(at.drillsKey.right);
  expect(at.drillsBox.top, 'the boxes under them').toBeGreaterThan(at.drillsKey.bottom);
  for (const [label, control] of [['drillsKeyLabel', 'drillsKey'], ['drillsScalePatternLabel', 'drillsScalePattern'], ['drillsFretLabel', 'fret']]) {
    expect(at[label].bottom, `${label} over its control`).toBeLessThanOrEqual(at[control].top);
    expect(at[label].left, `${label} at its control's left edge`).toBe(at[control].left);
  }
  await expect(page.locator('#drillsScalePattern'), 'the pattern, a list').toHaveText('Up and back');
  for (const box of await page.locator('#drillsBox button').all()) await expect(box).toBeEnabled();
  expect(await drawn(page.locator('#drillsBox [aria-pressed="true"]')), "the idle panel's box, outlined").toBe('outlined');
  expect(await drawn(page.locator('#drillsPattern [aria-pressed="true"]')), "the walk's finger order, filled").toBe('filled');

  await page.locator('#drillsBox').getByRole('button', { name: /^Box 2,/ }).click();
  await expect(page.locator('#drillsStage')).toHaveAttribute('aria-label', 'Scale');
  await expect(where, 'the scale, its key, its box and its pattern').toHaveText('Scale G major box 2 up and back down');
  await expect(where.locator('b'), 'the key and the box number marked').toHaveText(['G', '2']);
  await expect(page.locator('#drillsMeter')).toHaveText('60 bpm eighths 33 notes');
  await expect(page.locator('#drillsNeck .walk-dot'), 'a square a note').toHaveCount(33);
  const labels = await page.locator('#drillsNeck .walk-dot').allTextContents();
  expect([...new Set(labels)].toSorted(), 'each numbered by its place in the scale').toEqual(['1', '2', '3', '4', '5', '6', '7']);
  await expect(page.locator('#drillsStage').locator('.neck-dot, .timing-strip, .neck-finger'), "not the lessons' neck, its root yellow and its fingers named, nor a note strip").toHaveCount(0);
  await expect(page.locator('#drillsNeck .neck-cell.hand'), 'the places being played shaded').not.toHaveCount(0);

  // The panels: the scale's on the stage, the walk's idle, its title's square hollow and its picks outlined.
  await expect(scale).toHaveText('On the stage');
  await expect(spider).toHaveText('1 2 3 4 from fret 5');
  expect(await drawn(page.locator('#drillsBox [aria-pressed="true"]')), "the scale's box, filled").toBe('filled');
  expect(await drawn(page.locator('#drillsPattern [aria-pressed="true"]')), "the walk's finger order, outlined").toBe('outlined');
  expect(await drawn(page.locator('#drillsMode [aria-pressed="true"]')), 'Basic, outlined').toBe('outlined');
  const square = (heading: string) => page.locator(heading).evaluate((h2) => getComputedStyle(h2, '::before').backgroundColor);
  expect(await square('#drillsSpiderHeading'), "the idle panel's square hollow").toBe('rgba(0, 0, 0, 0)');
  expect(await square('#drillsScaleHeading'), "the one on the stage's filled").not.toBe('rgba(0, 0, 0, 0)');

  // The Legend reads the stage as the walk's does, in the scale's words.
  await page.locator('#drillsLegend').click();
  const key = page.locator('#drillsLegendPopover');
  await expect(key.locator('.legend-label')).toHaveText(['Neck', 'Tab', 'Map', 'Timing']);
  // Each item a swatch, a digit on those drawn with one, then what it means.
  await expect(key.getByRole('list', { name: 'Neck' }).locator('li')).toHaveText([
    '1Its number in the scale',
    '1Play now',
    'Being played',
    '1The rest of the box',
    'Once a run is over: every note there right and in time',
    "2Or how many weren't, coloured as the worst",
  ]);
  await expect(key.getByRole('list', { name: 'Tab' }).locator('li')).toHaveText(['5Fret, on its string', '5The note to play, in the box on the line']);
  await expect(key.getByRole('list', { name: 'Map' }).locator('li')).toHaveText(['A group, as the pattern plays them, coloured once played', 'The group on the line']);
});

test("drills: a scale's stage is the walk's, in the scale's words: its way up, then its way down, on the box's frets, on the line over the neck, the tab and the map; once over, the tab stops where it went wrong, the neck counts each place, and This run writes it as tab, a half over as many lines as it takes", async ({
  page,
}) => {
  await page.addInitScript(() => {
    if (!localStorage.getItem('helio:drills:v1'))
      localStorage.setItem('helio:drills:v1', JSON.stringify({ playing: 'scale', scale: { box: 1, pattern: 'straight', key: 'G', notes: 'eighths', bpm: 120 }, ladder: false }));
  });
  await page.goto('/#drills');
  await expect(page.locator('#micBadge')).toHaveText('Listening');
  await expect(page.locator('#drillsWhere')).toHaveText('Scale G major box 1 up and back down');
  const pos = page.locator('#drillsPos');
  const line = () => boxed(page);
  const map = page.locator('#drillsMap');

  // Before a run: the way up, on box 1's frets, and no turn to come; the neck the box, a square a note, numbered by the scale; the tab its frets, the
  // first on the line in its box; the map a mark a string, up then down.
  await expect(pos).toHaveText('Up, frets 2 to 5');
  await expect(page.locator('#drillsNeck .walk-dot')).toHaveCount(33);
  await expect(page.locator('#drillsNeck .walk-dot.now'), "the first, the low E's F sharp, the scale's 7").toHaveText('7');
  await expect(page.locator('#drillsTab .tab-note')).toHaveCount(33);
  await expect(page.locator('#drillsTab .tab-note').first(), 'its fret').toHaveText('2');
  await expect.poll(line).toBe('low E string, fret 2');
  await expect(page.locator('#drillsTab .tab-box')).toBeVisible();
  await expect(page.locator('#drillsTab .tab-view')).toHaveAccessibleName('The scale as tab: note 1 of 33 on the line, the low E string, fret 2');
  await expect(page.locator('#drillsTab .tab-notes .tab-pass'), 'each half named over the tab').toHaveText(['Up, frets 2 to 5', 'Down, frets 2 to 5']);
  await expect(map).toHaveAccessibleName("The scale's groups");
  await expect(map.locator('.map-fret'), 'each half by its way').toHaveText(['up', 'down']);
  await expect(map.locator('.map-pass').first().locator('.map-mark'), 'a mark a string on the way up').toHaveCount(6);
  // The map's Page Up brings the way down to the line: its first note the high e's fret 3, the top note played once, at the end of the way up.
  await map.focus();
  await page.keyboard.press('PageUp');
  await expect.poll(line).toBe('high e string, fret 3');
  await expect(pos).toHaveText('Down, frets 2 to 5');
  await expect(map).toHaveAttribute('aria-valuetext', 'group 7 of 12, down, frets 2 to 5');
  await page.keyboard.press('Home');
  await expect.poll(line).toBe('low E string, fret 2');

  // A preview steps the neck and the tab together.
  await page.locator('#drillsPreview').click();
  const together = () =>
    page.evaluate(() => {
      const neck = document.querySelector('#drillsNeck .walk-dot.now')?.getAttribute('title') ?? '';
      const tab = /, the (.+)$/.exec(document.querySelector('#drillsTab .tab-view')!.getAttribute('aria-label')!)![1];
      return neck.startsWith(`${tab},`) && tab !== 'low E string, fret 2';
    });
  await expect.poll(together, { message: 'the same note on the neck and on the line', intervals: [40] }).toBe(true);
  await expect.poll(line, { message: 'and resting in the box', intervals: [20] }).not.toBe('');
  await page.locator('#drillsPreview').click();

  // Played with the third note late and the seventh not played.
  await playScale(page, { box: 1, pattern: 'straight', key: 'G', bpm: 120 }, 600, { late: 2, skipped: 6 });
  await expect(page.locator('#drillsRuns')).toHaveText('1', { timeout: 25_000 });

  // The tab stops on the note not played, ringed, its line and box gone; the line over the neck goes; the neck counts each of the box's places.
  const picked = page.locator('#drillsTab .tab-note.sel');
  await expect(picked).toHaveAttribute('title', 'D string, fret 2');
  await expect(picked).toHaveClass(/missed/);
  await expect(page.locator('#drillsTab .tab-line')).toBeHidden();
  await expect(page.locator('#drillsTab .tab-box')).toBeHidden();
  await expect(pos).toHaveCount(0);
  await expect(page.locator('#drillsNeck .walk-dot'), 'each place once').toHaveCount(17);
  await expect(page.locator('#drillsNeck .walk-dot.ok')).toHaveCount(15);
  await expect(page.locator('#drillsNeck .walk-dot.missed')).toHaveAttribute('title', 'D string, fret 2, played twice, 1 not right and in time');
  await expect(page.locator('#drillsNeck .walk-dot.late')).toHaveAttribute('title', 'low E string, fret 5, played twice, 1 not right and in time');
  await expect(page.locator('#drillsNeck [title="high e string, fret 5, played once, right and in time"]'), 'the top note once').toHaveCount(1);
  await expect(map.locator('.map-mark').first()).toHaveClass(/late/);
  await expect(map.locator('.map-mark').nth(2)).toHaveClass(/missed/);

  // This run: a line a half, each with how many of its notes were right and in time; on a phone, two a half.
  const heads = page.locator('#drillsRunTab .run-tab-head');
  await expect(heads).toHaveText(['Up, frets 2 to 5 15 of 17', 'Down, frets 2 to 5 16 of 16']);
  await expect(page.locator('#drillsRunTab .run-note')).toHaveCount(33);
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(heads).toHaveText(['Up, frets 2 to 5 7 of 9', 'Frets 2 to 5, on 8 of 8', 'Down, frets 2 to 5 7 of 7', 'Frets 2 to 5, on 9 of 9']);
  await page.setViewportSize({ width: 1280, height: 720 });

  // In threes, run with nothing heard: each half has more notes than the walk has on a line, so it goes on over two lines, and four on a phone, the
  // lines' notes a column apart, and nothing sideways.
  await page.evaluate(() =>
    localStorage.setItem('helio:drills:v1', JSON.stringify({ playing: 'scale', scale: { box: 1, pattern: 'threes', key: 'G', notes: 'sixteenths', bpm: 160 }, ladder: false })),
  );
  await page.reload();
  await expect(page.locator('#drillsWhere')).toHaveText('Scale G major box 1 in threes');
  await page.keyboard.press('Space');
  await expect(page.locator('#drillsRuns')).toHaveText('1', { timeout: 25_000 });
  await expect(heads).toHaveText(['Up, frets 2 to 5 0 of 24', 'Frets 2 to 5, on 0 of 21', 'Down, frets 2 to 5 0 of 23', 'Frets 2 to 5, on 0 of 21']);
  const columns = (k: number) =>
    page.locator('#drillsRunTab .run-tab-line').nth(k).locator('.run-note').evaluateAll((notes) => notes.map((note) => Math.round(note.getBoundingClientRect().x)));
  expect((await columns(1)).slice(0, 20), "the lines' notes a column apart, one over another").toEqual((await columns(0)).slice(0, 20));
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(heads).toHaveCount(8);
  await expect(heads.first()).toHaveText('Up, frets 2 to 5 0 of 12');
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), 'nothing sideways').toBe(0);
});

test('drills: there is no switch between the exercises; pressing the pick a panel already has puts its exercise on the stage, as do Basic or Advanced, its key and a ladder of its own; Preview steps through the one on the stage', async ({
  page,
}) => {
  await page.addInitScript(() => {
    if (!localStorage.getItem('helio:ladder:v1')) localStorage.setItem('helio:ladder:v1', JSON.stringify({ 'spider:1324@3': { bpm: 76, clean: 0 }, 'scale:2:thirds': { bpm: 64, clean: 0 } }));
    if (!localStorage.getItem('helio:drills:v1')) localStorage.setItem('helio:drills:v1', JSON.stringify({ playing: 'scale', scale: { box: 2, pattern: 'thirds', key: 'G' } }));
  });
  await page.goto('/#drills');
  const where = page.locator('#drillsWhere');
  const spider = page.locator('#drillsSpiderState');
  const scale = page.locator('#drillsScaleState');
  const walk = 'Spider walk 1 2 3 4 from fret 5';
  const box = 'Scale G major box 2 in thirds';
  await expect(where).toHaveText(box);
  for (const name of ['Spider walk', 'Scale', 'Spider', 'Scales']) await expect(page.getByRole('button', { name, exact: true }), `no button named ${name}`).toHaveCount(0);
  await expect(page.locator('#drillsView').getByRole('tab')).toHaveCount(0);
  await expect(page.locator('#drillsView').getByRole('radio')).toHaveCount(0);

  // The pick each panel already has.
  await page.locator('#drillsPattern').getByRole('button', { name: '1 2 3 4' }).click();
  await expect(where).toHaveText(walk);
  await expect(spider).toHaveText('On the stage');
  await expect(scale).toHaveText('Box 2 in thirds');
  await page.locator('#drillsBox').getByRole('button', { name: /^Box 2,/ }).click();
  await expect(where).toHaveText(box);
  await page.locator('#drillsMode').getByRole('button', { name: 'Basic' }).click();
  await expect(where).toHaveText(walk);
  await choose(page.locator('#drillsScalePattern'), 'Thirds');
  await expect(where).toHaveText(box);
  await page.locator('#drillsMode').getByRole('button', { name: 'Advanced' }).click();
  await expect(where).toHaveText(walk);
  await expect(page.locator('#drillsPatternPanel')).toBeVisible();
  await choose(page.locator('#drillsKey'), 'G major');
  await expect(where, 'the key it already has').toHaveText(box);
  await choose(page.locator('#drillsOrder'), '1 2 3 4');
  await expect(where, 'the order it already has').toHaveText(walk);
  await page.locator('#drillsMode').getByRole('button', { name: 'Basic' }).click();

  // The stage's Preview steps through whichever exercise is on it, and a pick in the other panel ends it.
  const preview = page.locator('#drillsPreview');
  await page.locator('#drillsBox').getByRole('button', { name: /^Box 2,/ }).click();
  await preview.click();
  await expect(where).toHaveText(/^Preview\snote\s\d+\sof\s59$/);
  await expect(scale, 'the scale stays on the stage').toHaveText('On the stage');
  await page.locator('#drillsPattern').getByRole('button', { name: '1 2 3 4' }).click();
  await expect(preview).toHaveText('Preview');
  await expect(where).toHaveText(walk);
  await preview.click();
  await expect(where).toHaveText(/^Preview\snote\s\d+\sof\s44$/);
  await expect(spider).toHaveText('On the stage');
  await preview.click();
  await expect(where).toHaveText(walk);

  // A ladder puts its own exercise on the stage, with its picks.
  await page.locator('#drillsLadders button', { hasText: 'Box 2 thirds' }).click();
  await expect(where).toHaveText(box);
  await page.locator('#drillsLadders button', { hasText: '1 3 2 4' }).click();
  await expect(where).toHaveText('Spider walk 1 3 2 4 from fret 3');
  await expect(page.locator('#drillsNotes')).toHaveText('Eighths');
  await expect(page.locator('#drillsTempo')).toHaveText('76 bpm');
  await expect(spider).toHaveText('On the stage');
});

test("drills: a scale run played to the end climbs its own ladder; G major in eighths is the one Today climbs; in another key the box moves along the neck, and climbs a ladder of its own", async ({
  page,
}) => {
  // Box 1 learned, each key's ladder a clean run short of a step.
  await page.addInitScript(() => {
    if (localStorage.getItem('helio:ladder:v1')) return;
    localStorage.setItem('helio:ladder:v1', JSON.stringify({ 'scale:1:straight': { bpm: 100, clean: 1 }, 'scale:1:straight@D': { bpm: 96, clean: 1 } }));
    localStorage.setItem('helio:learn:scale-boxes:v1', JSON.stringify({ clean: { 1: 3 } }));
    localStorage.setItem('helio:drills:v1', JSON.stringify({ playing: 'scale', scale: { box: 1, pattern: 'straight', key: 'G', notes: 'eighths' } }));
  });
  await page.goto('/#drills');
  await expect(page.locator('#micBadge')).toHaveText('Listening');
  const ladders = page.locator('#drillsLadders button');
  const say = page.locator('#drillsSay');
  await expect(page.locator('#drillsWhere')).toHaveText('Scale G major box 1 up and back down');
  await expect(page.locator('#drillsTempo'), "the rung Today's box 1 climbs").toHaveText('100 bpm');
  await expect(ladders).toHaveText(['Box 1 up and back Today G major eighths 100 bpm', 'Box 1 up and back D major eighths 96 bpm']);
  await expect(page.locator('#drillsNeck .neck-no').first(), 'box 1 of G from fret 2').toHaveText('1');

  await playScale(page, { box: 1, pattern: 'straight', key: 'G', bpm: 100 }, 300);
  await expect(page.locator('#drillsBox button').first(), 'no picking another box while a run is under way').toBeDisabled();
  await expect(page.locator('#drillsKey'), 'nor another key').toBeDisabled();
  await expect(say, 'a clean run, the second in a row, climbs a step').toContainText(/clean\. Up to 104 bpm\./, { timeout: 25_000 });
  await expect(page.locator('#drillsTempo')).toHaveText('104 bpm');
  await expect(ladders.first()).toHaveText('Box 1 up and back Today G major eighths 104 bpm');

  // D major: the same box five frets up the neck, on a ladder of its own.
  await choose(page.locator('#drillsKey'), 'D major');
  await expect(page.locator('#drillsWhere')).toHaveText('Scale D major box 1 up and back down');
  await expect(page.locator('#drillsNeck .neck-no').first(), 'box 1 of D from fret 9').toHaveText('8');
  // A box's number is its fingering, so D's five don't run 1 to 5 up the neck: they're listed as they lie, the lowest first.
  await expect(page.locator('#drillsBox .seg-label'), "D's boxes, lowest first").toHaveText(['3', '4', '5', '1', '2']);
  await expect(page.locator('#drillsBox .seg-note'), 'and their frets').toHaveText(['2–5', '4–8', '6–10', '9–12', '11–15']);
  await expect(page.locator('#drillsBox [aria-pressed="true"]'), 'box 1 still the one picked').toHaveAccessibleName('Box 1, frets 9 to 12');
  await expect(page.locator('#drillsTempo')).toHaveText('96 bpm');
  await expect(page.locator('#drillsLadders button[aria-pressed="true"]')).toHaveText('Box 1 up and back D major eighths 96 bpm');
  await playScale(page, { box: 1, pattern: 'straight', key: 'D', bpm: 96 }, 400);
  await expect(say).toContainText(/clean\. Up to 100 bpm\./, { timeout: 25_000 });
  await expect(ladders, 'each key climbed on its own').toHaveText(['Box 1 up and back Today G major eighths 104 bpm', 'Box 1 up and back D major eighths 100 bpm']);
  await expect(page.locator('#drillsRuns')).toHaveText('2');
});

test('drills: Notes to a click and Tempo act on the exercise on the stage, each exercise remembering its own, after a reload too', async ({ page }) => {
  await page.goto('/#drills');
  const notes = page.locator('#drillsNotes');
  const tempo = page.locator('#drillsTempo');
  const walk = page.locator('#drillsPattern').getByRole('button', { name: '1 2 3 4' });
  const box = page.locator('#drillsBox').getByRole('button', { name: /^Box 1,/ });
  await page.locator('#drillsView .drills-ladder label.switch').click();
  await expect(page.getByRole('switch', { name: 'Tempo ladder' })).not.toBeChecked();

  // The walk in sixteenths at 68 bpm, the scale in quarters at 56.
  await choose(notes, 'Sixteenths');
  await page.locator('#drillsFaster').click();
  await page.locator('#drillsFaster').click();
  await expect(tempo).toHaveText('68 bpm');
  await box.click();
  await expect(notes, 'the scale as it starts').toHaveText('Eighths');
  await expect(tempo).toHaveText('60 bpm');
  await choose(notes, 'Quarters');
  await page.locator('#drillsSlower').click();
  await expect(tempo).toHaveText('56 bpm');
  await walk.click();
  await expect(notes).toHaveText('Sixteenths');
  await expect(tempo).toHaveText('68 bpm');
  await expect(page.locator('#drillsMeter')).toHaveText('68 bpm sixteenths 44 notes');

  await page.reload();
  await expect(page.locator('#drillsWhere')).toHaveText('Spider walk 1 2 3 4 from fret 5');
  await expect(notes).toHaveText('Sixteenths');
  await expect(tempo).toHaveText('68 bpm');
  await choose(page.locator('#drillsKey'), 'G major');
  await expect(page.locator('#drillsWhere')).toHaveText('Scale G major box 1 up and back down');
  await expect(notes).toHaveText('Quarters');
  await expect(tempo).toHaveText('56 bpm');
  await expect(page.locator('#drillsMeter')).toHaveText('56 bpm quarters 33 notes');
});

test("drills: Your ladders, under the stage, lists both exercises' ladders as tiles, the scales first, the one picked marked; picking one sets the page up for it", async ({
  page,
}) => {
  await page.addInitScript(() => {
    if (!localStorage.getItem('helio:ladder:v1'))
      localStorage.setItem('helio:ladder:v1', JSON.stringify({ 'scale:3:fours@B♭/sixteenths': { bpm: 84, clean: 0 }, 'spider:1423@7/quarters': { bpm: 72, clean: 0 } }));
  });
  await page.goto('/#drills');
  const ladders = page.locator('#drillsLadders button');
  const picked = page.locator('#drillsLadders button[aria-pressed="true"]');
  await expect(ladders).toHaveText(['Box 3 fours B♭ major sixteenths 84 bpm', '1 2 3 4 fret 5 quarters 60 bpm', '1 4 2 3 fret 7 quarters 72 bpm']);
  await expect(picked).toHaveText('1 2 3 4 fret 5 quarters 60 bpm');

  // Under the stage and its settings, as wide as they are; its tiles side by side, as many as fit.
  const place = await page.evaluate(() => {
    const box = (el: Element) => el.getBoundingClientRect();
    const [stage, settings, ladder] = [box(document.getElementById('drillsStage')!), box(document.querySelector('#drillsView [aria-label="Run settings"]')!), box(document.querySelector('#drillsView .drills-ladder')!)];
    return { under: ladder.top - settings.bottom, settingsUnder: settings.top - stage.bottom, left: ladder.left - stage.left, right: ladder.right - stage.right, tiles: [...document.querySelectorAll('#drillsLadders li')].map((li) => Math.round(li.getBoundingClientRect().top)) };
  });
  expect(place.settingsUnder, 'the run settings under the stage').toBeGreaterThan(0);
  expect(place.under, 'the ladder under them').toBeGreaterThan(0);
  expect(Math.abs(place.left) + Math.abs(place.right), "the stage's width").toBeLessThan(1);
  expect(new Set(place.tiles).size, 'three tiles in a row').toBe(1);
  await expect(page.locator('#drillsView .side-col .drills-ladder'), 'not in the side column').toHaveCount(0);

  // The scale's: on the stage, its box, pattern, key and note value picked, at its tempo.
  await ladders.first().click();
  const where = page.locator('#drillsWhere');
  await expect(where).toHaveText('Scale B♭ major box 3 in fours');
  expect(await where.evaluate((el) => (el as HTMLElement).innerText), 'the key spelled as it is, set in capitals').toContain('B♭ MAJOR');
  await expect(page.locator('#drillsScaleState')).toHaveText('On the stage');
  await expect(page.locator('#drillsBox [aria-pressed="true"] .seg-label')).toHaveText('3');
  await expect(page.locator('#drillsScalePattern')).toHaveText('Fours');
  await expect(page.locator('#drillsKey')).toHaveText('B♭ major');
  await expect(page.locator('#drillsNotes')).toHaveText('Sixteenths');
  await expect(page.locator('#drillsTempo')).toHaveText('84 bpm');
  await expect(picked).toHaveText('Box 3 fours B♭ major sixteenths 84 bpm');

  // A walk's: on the stage, from its fret, in its note value, at its tempo.
  await ladders.last().click();
  await expect(where).toHaveText('Spider walk 1 4 2 3 from fret 7');
  await expect(page.locator('#drillsFret')).toHaveText('Fret 7');
  await expect(page.locator('#drillsNotes')).toHaveText('Quarters');
  await expect(page.locator('#drillsTempo')).toHaveText('72 bpm');
  await expect(page.locator('#drillsScaleState')).toHaveText('Box 3 in fours');
});

test('drills: a scale run is kept in History, read as the stage says it: its box, pattern and key', async ({ page }) => {
  // Off the ladder, fast, so a run played to the end with nothing heard is over in a few seconds.
  await page.addInitScript(() => {
    if (!localStorage.getItem('helio:drills:v1'))
      localStorage.setItem('helio:drills:v1', JSON.stringify({ playing: 'scale', scale: { box: 1, pattern: 'straight', key: 'B♭', notes: 'sixteenths', bpm: 160 }, ladder: false }));
  });
  await page.goto('/#drills');
  await expect(page.locator('#micBadge')).toHaveText('Listening');
  await expect(page.locator('#drillsWhere')).toHaveText('Scale B♭ major box 1 up and back down');
  await page.keyboard.press('Space');
  await expect(page.locator('#drillsRuns'), 'played to the end').toHaveText('1', { timeout: 15_000 });
  await expect(page.locator('#drillsGood'), 'This run counts it').toHaveText('0/33');
  await expect(page.locator('#drillsRunTab .run-tab-head'), 'and writes it as tab, a line a half, on the box\'s frets three up').toHaveText(['Up, frets 5 to 8 0 of 17', 'Down, frets 5 to 8 0 of 16']);

  const table = page.locator('#drillsHistoryList');
  await expect(table.getByRole('columnheader').nth(1), 'the column named for both exercises').toHaveText('Exercise');
  const rows = table.getByRole('row');
  await expect(rows.nth(1).getByRole('cell')).toHaveText([/\d{1,2}:\d{2}/, 'Box 1 up and back down B♭ major', 'sixteenths', '160 bpm', '0%']);
  await expect(rows.nth(1).getByRole('cell').nth(1).locator('b'), 'the box and the key marked').toHaveText(['Box 1', 'B♭']);
  await expect(rows.nth(2)).toHaveText('off the ladder');
  await expect(rows.nth(2).locator('.drill-strip li'), 'a tick for each note').toHaveCount(33);
  await page.reload();
  await expect(rows.nth(1).getByRole('cell').nth(1)).toHaveText('Box 1 up and back down B♭ major');
});

test("drills: under the boxes, the lesson that teaches the one picked: learned, a check and a link to revisit it; not yet, a link to go to it", async ({ page }) => {
  await page.addInitScript(() => {
    if (!localStorage.getItem('helio:learn:scale-boxes:v1')) localStorage.setItem('helio:learn:scale-boxes:v1', JSON.stringify({ clean: { 1: 3, 2: 2 } }));
  });
  await page.goto('/#drills');
  const lesson = page.locator('#drillsBoxLesson');
  await expect(lesson).toHaveText('Learned in lesson 2 Revisit');
  await expect(lesson.locator('svg.check')).toBeVisible();
  await expect(lesson.getByRole('link', { name: 'Revisit' })).toHaveAttribute('href', '#learn/scale-box-1');

  // Box 2, two clean runs of three in: not learned yet.
  await page.locator('#drillsBox').getByRole('button', { name: /^Box 2,/ }).click();
  await expect(lesson).toHaveText('Taught in lesson 3 Go to lesson');
  await expect(lesson.locator('svg.check')).toHaveCount(0);
  await expect(lesson.getByRole('link', { name: 'Go to lesson' })).toHaveAttribute('href', '#learn/scale-box-2');
  await expect(page.locator('#drillsWhere'), 'open all the same').toHaveText('Scale G major box 2 up and back down');

  // Boxes 3 to 5 share a lesson, which the link opens.
  await page.locator('#drillsBox').getByRole('button', { name: /^Box 5,/ }).click();
  await expect(lesson).toHaveText('Taught in lesson 4 Go to lesson');
  await lesson.getByRole('link', { name: 'Go to lesson' }).click();
  await expect(page).toHaveURL(/#learn\/scale-boxes-3-5$/);
  await expect(page.locator('#lessonCrumb')).toContainText('Boxes 3 to 5');
});
