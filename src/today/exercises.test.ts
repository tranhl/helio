import { expect, test } from 'vitest';
import { inView, orderOnString, SCALE_PATTERNS, scaleRun, spiderFingers, spiderWalk, stackDepths } from './exercises.ts';
import { G_MAJOR, degreeOf, midiAt } from '../learn/scale/scale.ts';
import { BOX_NUMBERS } from '../learn/scale/scale.ts';

const frets = (places: { string: number; fret: number }[]) => places.map((p) => `${p.string}:${p.fret}`).join(' ');

test('the spider walk goes up each string, then bounces off the high e straight back down on the same frets', () => {
  const walk = spiderWalk(1);
  expect(walk, 'the high e once, every other string twice').toHaveLength(44);
  expect(frets(walk.slice(0, 5))).toBe('0:1 0:2 0:3 0:4 1:1');
  expect(frets(walk.slice(23, 26)), 'the high e, then the B string from the index').toBe('5:4 4:1 4:2');
  expect(walk.filter((p) => p.string === 5)).toHaveLength(4);
  expect(walk.at(-1)).toEqual({ string: 0, fret: 4 });
});

test('a spider pattern puts the fingers down in its order, and on the way back too, on the same frets', () => {
  const walk = spiderWalk(5, '1324');
  expect(frets(walk.slice(0, 8))).toBe('0:5 0:7 0:6 0:8 1:5 1:7 1:6 1:8');
  expect(frets(walk.slice(24, 28))).toBe('4:5 4:7 4:6 4:8'); // the B string, back: 1 3 2 4
  expect(frets(spiderWalk(5, '1423').slice(0, 4))).toBe('0:5 0:8 0:6 0:7');
});

test('each scale pattern plays only the box, starts and ends on its lowest note, and never repeats a note', () => {
  for (const box of BOX_NUMBERS) {
    for (const pattern of SCALE_PATTERNS) {
      const run = scaleRun(box, pattern);
      const midis = run.map(midiAt);
      const lowest = Math.min(...midis);
      expect(midis.every((m) => degreeOf(m, G_MAJOR) > 0), `box ${box} ${pattern}: in G major`).toBe(true);
      expect(midis[0], `box ${box} ${pattern}: starts lowest`).toBe(lowest);
      expect(midis.at(-1), `box ${box} ${pattern}: ends lowest`).toBe(lowest);
      expect(midis.some((m, i) => i > 0 && m === midis[i - 1]), `box ${box} ${pattern}: a note twice running`).toBe(false);
    }
  }
});

test('box 1 in threes goes 1 2 3, 2 3 4 … to the top, and down the same way', () => {
  const straight = scaleRun(1, 'straight');
  const notes = straight.slice(0, (straight.length + 1) / 2); // up, the top once
  const threes = scaleRun(1, 'threes');
  expect(threes.slice(0, 6)).toEqual([notes[0], notes[1], notes[2], notes[1], notes[2], notes[3]]);
  // Up: a group of three from each note but the top two; down the same, the top note shared.
  expect(threes).toHaveLength(2 * 3 * (notes.length - 2) - 1);
  expect(scaleRun(1, 'thirds').slice(0, 4)).toEqual([notes[0], notes[2], notes[1], notes[3]]);
});

test('each note of the spider walk is played by the finger for its fret, both ways', () => {
  const fingers = spiderFingers(5, spiderWalk(5, '1324'));
  expect(fingers.slice(0, 4)).toEqual([1, 3, 2, 4]);
  expect(fingers.slice(24, 28)).toEqual([1, 3, 2, 4]);
});

test('the notes in view are the four on the string being played and the four on the next', () => {
  const shown = (now: number) => [...spiderWalk(5).keys()].filter((i) => inView(i, now));
  expect(shown(-1), 'before a run: the first two strings').toEqual([0, 1, 2, 3, 4, 5, 6, 7]);
  expect(shown(10)).toEqual([8, 9, 10, 11, 12, 13, 14, 15]);
  expect(shown(41), 'the last string: nothing after it').toEqual([40, 41, 42, 43]);
  expect(shown(Infinity), 'after a run: every note').toHaveLength(44);
});

test('a place played twice shows the note due there in front: the first, then the second as it comes up', () => {
  const walk = spiderWalk(5); // every place is played on the way up and again on the way back
  const first = walk.findIndex((p) => p.string === 0 && p.fret === 6);
  const second = walk.findIndex((p, i) => i > first && p.string === 0 && p.fret === 6); // the low E, fret 6, on the way back
  const before = stackDepths(walk, -1);
  expect([before[first], before[second]]).toEqual([0, 1]);
  const stringBefore = (Math.floor(second / 4) - 1) * 4; // its first note: from there, the second is in view
  expect(stackDepths(walk, stringBefore - 1)[second], 'not in view yet').toBe(1);
  const coming = stackDepths(walk, stringBefore);
  expect([coming[first], coming[second]]).toEqual([-1, 0]);
  const after = stackDepths(walk, Infinity);
  expect([after[first], after[second]]).toEqual([-1, 0]);
});

test('where both notes at a place are in view, the sooner is in front', () => {
  // Four notes up a string and straight back down it: the way back is the next four, in view.
  const walk = [5, 6, 7, 8, 8, 7, 6, 5].map((fret) => ({ string: 5, fret }));
  const first = walk.findIndex((p) => p.fret === 8);
  const second = walk.findIndex((p, i) => i > first && p.fret === 8);
  expect(inView(second, first), 'both in view').toBe(true);
  const depths = stackDepths(walk, first - 1);
  expect([depths[first], depths[second]]).toEqual([0, 1]);
  const played = stackDepths(walk, first + 1);
  expect([played[first], played[second]]).toEqual([-1, 0]);
});

test('each note is numbered by when it is played on its string: across the frets, 1 3 2 4 reads 1 3 2 4, and 1 4 2 3 reads 1 3 4 2', () => {
  const across = (pattern: '1324' | '1423') =>
    spiderWalk(5, pattern)
      .slice(0, 4)
      .map((place, i) => ({ fret: place.fret, order: orderOnString(i) }))
      .toSorted((a, b) => a.fret - b.fret)
      .map((note) => note.order);
  expect(across('1324')).toEqual([1, 3, 2, 4]);
  expect(across('1423')).toEqual([1, 3, 4, 2]);
  expect(orderOnString(24), 'the way back starts each string afresh').toBe(1);
});
