/** Drills: the scale boxes: picked and drawn on the stage, played, climbing their ladders, beside the spider walk, kept in History, and the lesson that teaches each. */
import { test, expect, choose } from './fixtures.ts';
import './drills.types.ts';
import type { Locator, Page } from '@playwright/test';
import type { BoxNumber } from '../src/learn/scale/scale.types.ts';
import type { ScalePattern } from '../src/today/today.types.ts';
import { boxed } from './drills.ts';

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

test('drills: picking a box puts the scale on the stage, drawn on the neck as the walk is, each square numbered by its place in the scale, the finger for each fret named under it; its panel says so, and the Spider walk panel says what it would play, its picks outlined', async ({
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
  await expect(page.locator('#drillsStage').locator('.neck-dot, .timing-strip'), "not the lessons' neck, its root yellow, nor a note strip").toHaveCount(0);
  // Under the neck, frets 3 to 9, the finger for each fret of the box: the index finger on fret 5, and fret 4 a stretch.
  await expect(page.locator('#drillsNeck .neck-finger'), 'the finger for each fret').toHaveText(['', 'reach', 'index', 'middle', 'ring', 'pinky', '']);
  // A place has a square for the way up and one for the way down.
  await expect(page.locator('#drillsNeck [title="low E string, fret 5, number 2 in the scale, index finger"]'), "a square's finger in its title").toHaveCount(2);
  await expect(page.locator('#drillsNeck [title="D string, fret 4, number 7 in the scale, index finger, stretched back a fret"]')).toHaveCount(2);
  await expect(page.locator('#drillsNeck'), 'and said for a screen reader').toHaveAttribute('aria-label', /each note numbered by its place in the scale, .* the finger that plays each fret named under it$/);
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
    "1The note's place in the scale: 1 is the root",
    'ringUnder each fret: the finger that plays it',
    'reachA fret your index finger or pinky stretches to',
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
  await expect(heads).toHaveText(['Up, frets 2 to 5 0 of 24', 'Frets 2 to 5, on 0 of 21', 'Down, frets 2 to 5 0 of 24', 'Frets 2 to 5, on 0 of 21']);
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
  await expect(where).toHaveText(/^Preview\snote\s\d+\sof\s60$/);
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

test('drills: Triplets are in Notes to a click for a scale in threes alone, three notes to a click; out of threes, a scale in triplets goes back to eighths', async ({ page }) => {
  await page.goto('/#drills');
  const notes = page.locator('#drillsNotes');
  const pattern = page.locator('#drillsScalePattern');
  const meter = page.locator('#drillsMeter');
  /** The list's choices, opened and closed again. */
  const listed = async () => {
    await notes.click();
    const names = await page.locator(`#${await notes.getAttribute('aria-controls')}`).getByRole('button').allTextContents();
    await page.keyboard.press('Escape');
    return names.map((name) => name.trim());
  };
  expect(await listed(), 'the spider walk').toEqual(['Quarters', 'Eighths', 'Sixteenths']);
  await page.locator('#drillsBox').getByRole('button', { name: /^Box 1,/ }).click();
  expect(await listed(), 'the scale up and back').toEqual(['Quarters', 'Eighths', 'Sixteenths']);

  await choose(pattern, 'Threes');
  await expect(notes, 'threes keeps the note value it had').toHaveText('Eighths');
  expect(await listed(), 'in threes').toEqual(['Quarters', 'Eighths', 'Triplets', 'Sixteenths']);
  await choose(notes, 'Triplets');
  // 15 groups of three up and 15 down, the top note played both ways: a group to a click.
  await expect(meter).toHaveText('60 bpm triplets 90 notes');

  await page.reload();
  await expect(notes, 'kept across a reload').toHaveText('Triplets');
  await expect(page.locator('#drillsWhere')).toHaveText('Scale G major box 1 in threes');
  await choose(pattern, 'Fours');
  await expect(notes, 'out of threes').toHaveText('Eighths');
  expect(await listed()).toEqual(['Quarters', 'Eighths', 'Sixteenths']);
  await expect(meter).toHaveText('60 bpm eighths 112 notes');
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
