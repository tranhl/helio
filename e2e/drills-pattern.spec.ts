/** Drills: the spider walk's pattern, on Basic and Advanced: its editor, an order of your own, and the way back up. */
import { test, expect, choose } from './fixtures.ts';
import './drills.types.ts';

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
