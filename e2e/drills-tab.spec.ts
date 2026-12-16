/** Drills: the walk as tab on the stage: Preview stepping through it, the tab moving under its line, by hand or by its map, and where it stops once a run is over. */
import { test, expect } from './fixtures.ts';
import './drills.types.ts';
import type { Page } from '@playwright/test';
import { boxed } from './drills.ts';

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
