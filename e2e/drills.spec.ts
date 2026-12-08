import { test, expect } from './fixtures.ts';
import type { TimingPlan } from '../src/today/timing.types.ts';

declare global {
  interface Window {
    preparedWalk: { plan: TimingPlan; ids: number[] };
  }
}

test('drills: the spider walk in the order and from the fret picked climbs its own rung; from fret 5, the one Today climbs', async ({ page }) => {
  await page.addInitScript(() => {
    if (!localStorage.getItem('helio:ladder:v1'))
      localStorage.setItem('helio:ladder:v1', JSON.stringify({ 'spider:1324': { bpm: 88, clean: 0 }, 'spider:1423@1': { bpm: 120, clean: 1 } }));
  });
  await page.goto('/#drills');
  await expect(page.locator('#micBadge')).toHaveText('Listening');
  const pattern = page.locator('#drillsPattern');
  const fret = page.locator('#drillsFret');

  // From fret 5, each order is on the rung Today's spider walk climbs.
  await pattern.getByRole('button', { name: '1 3 2 4' }).click();
  await fret.getByRole('button', { name: 'Fret 5' }).click();
  await expect(page.locator('#drillsTempo')).toContainText('88 bpm');

  // From fret 1, on a rung of its own, the open strings and the nut beside the walk.
  await pattern.getByRole('button', { name: '1 4 2 3' }).click();
  await fret.getByRole('button', { name: 'Fret 1' }).click();
  await expect(page.locator('#drillsTempo')).toHaveText('120 bpm');
  await expect(page.locator('#drillsNeck .neck-no').first()).toHaveText('0');
  // Each square says when it's played on its string: 1 4 2 3 reads 1 3 4 2 across the frets, on the A and the low E.
  await expect(page.locator('#drillsNeck .walk-dot:not(.far)')).toHaveText(['1', '3', '4', '2', '1', '3', '4', '2']);

  await page.evaluate(async () => {
    const { planRun } = await import('/src/today/timing.ts');
    const { spiderWalk } = await import('/src/today/exercises.ts');
    const plan = planRun(spiderWalk(1, '1423'), { bpm: 120, perBeat: 2 });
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
  await expect(page.locator('#drillsNeck .walk-dot.tight')).not.toHaveCount(0);

  // The same order from fret 5 hasn't moved.
  await fret.getByRole('button', { name: 'Fret 5' }).click();
  await expect(page.locator('#drillsTempo')).toContainText('60 bpm');
  await expect(page.locator('#drillsSay'), 'before Start, what the count-in is').toHaveText('4 clicks count you in, then play a note on each.');
  await expect(page.locator('#drillsStart .countdown-count')).toHaveCount(0);

  // The picks are kept, and the run counts on Today's grid.
  await page.reload();
  await expect(pattern.getByRole('button', { name: '1 4 2 3' })).toHaveAttribute('aria-pressed', 'true');
  await expect(fret.getByRole('button', { name: 'Fret 5' })).toHaveAttribute('aria-pressed', 'true');
  await page.goto('/#today');
  await expect(page.locator('#contribTitle')).toHaveText('1 contribution in the last year');
});

test('drills: the tempo is set by hand; with the ladder off, runs are played at it and leave the ladder as it was', async ({ page }) => {
  await page.addInitScript(() => {
    if (!localStorage.getItem('helio:ladder:v1')) localStorage.setItem('helio:ladder:v1', JSON.stringify({ 'spider:1234': { bpm: 100, clean: 1 } }));
  });
  await page.goto('/#drills');
  await expect(page.locator('#micBadge')).toHaveText('Listening');
  const tempo = page.locator('#drillsTempo');
  const ladderOn = page.getByRole('switch', { name: 'Tempo ladder' });
  const rung = page.getByRole('button', { name: '1 2 3 4 from fret 5' });
  await expect(ladderOn).toBeChecked();
  await expect(tempo).toHaveText('100 bpm');

  // Off the ladder, the tempo stays where the rung had it, and is set by hand; it's kept.
  await page.locator('#drillsView label.switch').click();
  await expect(ladderOn).not.toBeChecked();
  await expect(tempo).toHaveText('100 bpm');
  for (let i = 0; i < 5; i++) await page.locator('#drillsFaster').click();
  await expect(tempo).toHaveText('120 bpm');
  await expect(page.locator('#drillsClean')).toHaveText('–');
  await page.reload();
  await expect(page.locator('#micBadge')).toHaveText('Listening');
  await expect(ladderOn).not.toBeChecked();
  await expect(tempo).toHaveText('120 bpm');

  await page.evaluate(async () => {
    const { planRun } = await import('/src/today/timing.ts');
    const { spiderWalk } = await import('/src/today/exercises.ts');
    const plan = planRun(spiderWalk(5, '1234'), { bpm: 120, perBeat: 2 });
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
  await expect(rung).toHaveText('100');

  // Back on, the rung is as it was, one clean run in; a tempo set there starts its clean runs over.
  await page.locator('#drillsView label.switch').click();
  await expect(tempo).toHaveText('100 bpm');
  await expect(page.locator('#drillsClean')).toHaveText('1/2');
  await page.locator('#drillsSlower').click();
  await expect(tempo).toHaveText('96 bpm');
  await expect(page.locator('#drillsClean')).toHaveText('0/2');
  await expect(rung).toHaveText('96');
});

test('drills: the walk is played in the note value picked, each climbing a rung of its own; eighths from fret 5 are the rung Today climbs', async ({ page }) => {
  await page.addInitScript(() => {
    if (!localStorage.getItem('helio:ladder:v1'))
      localStorage.setItem('helio:ladder:v1', JSON.stringify({ 'spider:1234': { bpm: 100, clean: 0 }, 'spider:1234/quarters': { bpm: 152, clean: 1 } }));
  });
  await page.goto('/#drills');
  await expect(page.locator('#micBadge')).toHaveText('Listening');
  const notes = page.locator('#drillsNotes');
  const meter = page.locator('#drillsMeter');
  const tempo = page.locator('#drillsTempo');
  const rung = page.getByRole('button', { name: '1 2 3 4 from fret 5' });
  await expect(notes).toHaveValue('eighths');
  await expect(meter).toHaveText('100 bpm · eighths · 44 notes');
  await expect(rung).toHaveText('100');

  // In quarters, a rung of their own, and the ladder beside shows the rungs in quarters.
  await notes.selectOption('quarters');
  await expect(meter).toHaveText('152 bpm · quarters · 44 notes');
  await expect(tempo).toHaveText('152 bpm');
  await expect(rung).toHaveText('152');
  await expect(page.locator('.drills-ladder .hint')).toContainText('These are in quarters.');

  // A note to each click, played clean: a step up.
  await page.evaluate(async () => {
    const { planRun } = await import('/src/today/timing.ts');
    const { spiderWalk } = await import('/src/today/exercises.ts');
    const plan = planRun(spiderWalk(5, '1234'), { bpm: 152, perBeat: 1 });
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
  await notes.selectOption('eighths');
  await expect(tempo).toHaveText('100 bpm');
  await notes.selectOption('quarters');
  await page.reload();
  await expect(page.locator('#micBadge')).toHaveText('Listening');
  await expect(notes).toHaveValue('quarters');
  await expect(tempo).toHaveText('156 bpm');
});

test('drills: the Legend on the neck’s card opens what its notes and colours mean, and a click elsewhere closes it', async ({ page }) => {
  await page.goto('/#drills');
  const legend = page.locator('#drillsStage #drillsLegend');
  const key = page.locator('#drillsLegendPopover');
  await expect(key, 'hidden until the button is pressed').toBeHidden();
  await legend.click();
  await expect(key.locator('.legend-label'), 'two groups, each named').toHaveText(['Notes', 'Timing']);
  await expect(key.getByRole('list', { name: 'Notes' }).locator('li')).toHaveCount(4);
  await expect(key.getByRole('list', { name: 'Timing' }).locator('li')).toHaveText(['Within 30 ms', 'Within 60 ms', 'Early or late', 'Wrong note', 'Not heard']);
  await expect(key).toContainText('A run is clean with 90% of its notes right');
  await page.locator('#drillsLadderHeading').click();
  await expect(key).toBeHidden();
  await expect(legend).toHaveAttribute('aria-expanded', 'false');
});
