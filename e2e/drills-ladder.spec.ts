/** Drills: the tempo ladder, a rung for each walk and note value; the tempo set by hand; the ladders listed under the stage. */
import { test, expect, choose } from './fixtures.ts';
import './drills.types.ts';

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
