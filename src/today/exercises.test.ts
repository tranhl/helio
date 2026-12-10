import { expect, test } from 'vitest';
import {
  inView,
  isFingerOrder,
  orderInGroup,
  patternCode,
  plainest,
  readPattern,
  SCALE_PATTERNS,
  scaleRun,
  SHAPES,
  simplePattern,
  spiderFingers,
  spiderWalk,
  stackDepths,
  withFingerOn,
} from './exercises.ts';
import { G_MAJOR, degreeOf, midiAt } from '../learn/scale/scale.ts';
import { BOX_NUMBERS } from '../learn/scale/scale.ts';
import type { FingerOrder, SpiderPattern, SpiderShape, StringUp } from './today.types.ts';

const frets = (places: { string: number; fret: number }[]) => places.map((p) => `${p.string}:${p.fret}`).join(' ');

/** Every finger order, and every shape (its lowest string 0). */
const ORDERS = Array.from({ length: 4321 - 1234 + 1 }, (_, i) => String(1234 + i)).filter(isFingerOrder);
const STRING_UPS: StringUp[] = [0, 1, 2, 3];
const ALL_SHAPES = STRING_UPS.flatMap((a) => STRING_UPS.flatMap((b) => STRING_UPS.flatMap((c) => STRING_UPS.map((d): SpiderShape => [a, b, c, d])))).filter(
  (shape) => Math.min(...shape) === 0,
);
const EVERY_PATTERN: SpiderPattern[] = ORDERS.flatMap((order) =>
  ALL_SHAPES.flatMap((strings) => [false, true].flatMap((reverse) => [false, true].map((mirror) => ({ order, strings, reverse, mirror })))),
);

const pattern = (order: FingerOrder, strings: SpiderShape, way: { reverse?: boolean; mirror?: boolean } = {}): SpiderPattern => ({
  order,
  strings,
  reverse: way.reverse ?? false,
  mirror: way.mirror ?? false,
});

/**
 * Groups of a walk from `fret` as tab, in finger numbers, the B string on top and the low E at
 * the bottom: each note three columns, the finger in the middle.
 */
function tab(walk: { string: number; fret: number }[], fret: number, groups: number[]) {
  const names = ['E', 'A', 'D', 'G', 'B'];
  return [4, 3, 2, 1, 0]
    .map((string) => `${names[string]}|${groups.map((g) => walk.slice(4 * g, 4 * g + 4).map((p) => (p.string === string ? `-${p.fret - fret + 1}-` : '---')).join('')).join('|')}|`)
    .join('\n');
}

test('the spider walk goes up each string, then bounces off the high e straight back down on the same frets', () => {
  const walk = spiderWalk(1);
  expect(walk, 'the high e once, every other string twice').toHaveLength(44);
  expect(frets(walk.slice(0, 5))).toBe('0:1 0:2 0:3 0:4 1:1');
  expect(frets(walk.slice(23, 26)), 'the high e, then the B string from the index').toBe('5:4 4:1 4:2');
  expect(walk.filter((p) => p.string === 5)).toHaveLength(4);
  expect(walk.at(-1)).toEqual({ string: 0, fret: 4 });
});

test('a spider pattern puts the fingers down in its order, and on the way back too, on the same frets', () => {
  const walk = spiderWalk(5, simplePattern('1324'));
  expect(frets(walk.slice(0, 8))).toBe('0:5 0:7 0:6 0:8 1:5 1:7 1:6 1:8');
  expect(frets(walk.slice(24, 28))).toBe('4:5 4:7 4:6 4:8'); // the B string, back: 1 3 2 4
  expect(frets(spiderWalk(5, simplePattern('1423')).slice(0, 4))).toBe('0:5 0:8 0:6 0:7');
});

test('on one string, every order from every fret, reversed and mirrored too, is the walk Today plays: once down and back', () => {
  // Each string low E to high e in the order, then straight back from the B string: in the order, or backwards when reversed or mirrored (not both).
  const today = (fret: number, order: string, backwards: boolean) => {
    const across = (strings: number[], fingers: string[]) => strings.flatMap((string) => fingers.map((finger) => ({ string, fret: fret + Number(finger) - 1 })));
    return [...across([0, 1, 2, 3, 4, 5], [...order]), ...across([4, 3, 2, 1, 0], backwards ? [...order].toReversed() : [...order])];
  };
  for (const order of ORDERS)
    for (let fret = 1; fret <= 9; fret++)
      for (const reverse of [false, true])
        for (const mirror of [false, true])
          expect(spiderWalk(fret, pattern(order, [0, 0, 0, 0], { reverse, mirror })), `${order}${reverse ? 'r' : ''}${mirror ? 'm' : ''} from fret ${fret}`).toEqual(
            today(fret, order, reverse !== mirror),
          );
});

test('each shape goes down a string at a time till its top string is the high e, the top group once, then back up to the low E', () => {
  // `turn`: the top group's first note.
  const shapes = [
    { name: 'One string', notes: 44, turn: 20, first: '0:5 0:6 0:7 0:8', top: '5:5 5:6 5:7 5:8', back: '4:5 4:6 4:7 4:8' },
    { name: 'Two strings', notes: 36, turn: 16, first: '0:5 1:6 0:7 1:8', top: '4:5 5:6 4:7 5:8', back: '3:5 4:6 3:7 4:8' },
    { name: 'Skip a string', notes: 52, turn: 12, first: '0:5 2:6 0:7 2:8', top: '3:5 5:6 3:7 5:8', back: '2:5 4:6 2:7 4:8' },
    { name: 'Diagonal', notes: 52, turn: 8, first: '0:5 1:6 2:7 3:8', top: '2:5 3:6 4:7 5:8', back: '1:5 2:6 3:7 4:8' },
  ];
  expect(SHAPES.map((shape) => shape.name)).toEqual(shapes.map((shape) => shape.name));
  for (const [i, { name, notes, turn, first, top, back }] of shapes.entries()) {
    const walk = spiderWalk(5, pattern('1234', SHAPES[i].strings));
    expect(walk, name).toHaveLength(notes);
    expect(frets(walk.slice(0, 4)), `${name}: the first group`).toBe(first);
    expect(frets(walk.slice(turn, turn + 4)), `${name}: the top group`).toBe(top);
    expect(frets(walk.slice(turn + 4, turn + 8)), `${name}: the first group back up`).toBe(back);
    expect(frets(walk.slice(-4)), `${name}: the last group, where the walk began`).toBe(first);
  }
});

test('a shape that turns sooner than one string goes down and back again till its run is about as long, bouncing off the low E as off the high e', () => {
  // By the shape's highest string: on one string, once down and back; one string up, once; two up, twice; three up, three times.
  const notes = [44, 36, 52, 52];
  for (const strings of ALL_SHAPES) expect(spiderWalk(5, pattern('1234', strings)), strings.join('')).toHaveLength(notes[Math.max(...strings)]);
  // The diagonal reversed, back up to the A string, then the low E's group once, as on the way back, then down again from the A string.
  const walk = spiderWalk(5, pattern('1234', [0, 1, 2, 3], { reverse: true }));
  expect(tab(walk, 5, [3, 4, 5])).toBe(
    [
      'B|----------1-|------------|----------4-|',
      'G|-------2----|----------1-|-------3----|',
      'D|----3-------|-------2----|----2-------|',
      'A|-4----------|----3-------|-1----------|',
      'E|------------|-4----------|------------|',
    ].join('\n'),
  );
  expect(walk.slice(20, 32), 'the second time down and back is the first again, from the A string').toEqual(walk.slice(4, 16));
  expect(walk.slice(-4), 'the walk ends on the low E').toEqual(walk.slice(16, 20));
});

test('the diagonal reversed: back up, each note keeps its string and the fingers run backwards', () => {
  const walk = spiderWalk(5, pattern('1234', [0, 1, 2, 3], { reverse: true }));
  expect(tab(walk, 5, [0, 1]), 'down').toBe(
    ['B|------------|----------4-|', 'G|----------4-|-------3----|', 'D|-------3----|----2-------|', 'A|----2-------|-1----------|', 'E|-1----------|------------|'].join('\n'),
  );
  expect(tab(walk, 5, [3, 4]), 'back up').toBe(
    ['B|----------1-|------------|', 'G|-------2----|----------1-|', 'D|----3-------|-------2----|', 'A|-4----------|----3-------|', 'E|------------|-4----------|'].join('\n'),
  );
});

test('the diagonal mirrored: back up, each group is played backwards; reversed and mirrored, the fingers in order down the strings', () => {
  const mirrored = spiderWalk(5, pattern('1234', [0, 1, 2, 3], { mirror: true }));
  expect(tab(mirrored, 5, [3, 4])).toBe(
    ['B|-4----------|------------|', 'G|----3-------|-4----------|', 'D|-------2----|----3-------|', 'A|----------1-|-------2----|', 'E|------------|----------1-|'].join('\n'),
  );
  const both = spiderWalk(5, pattern('1234', [0, 1, 2, 3], { reverse: true, mirror: true }));
  expect(tab(both, 5, [3, 4])).toBe(
    ['B|-1----------|------------|', 'G|----2-------|-1----------|', 'D|-------3----|----2-------|', 'A|----------4-|-------3----|', 'E|------------|----------4-|'].join('\n'),
  );
  expect(both.slice(0, 12), 'the way down is the same').toEqual(mirrored.slice(0, 12));
});

test('on one string, reversing and mirroring play the same, and the two together play the walk as it goes down', () => {
  const plain = spiderWalk(5, simplePattern('1324'));
  const reversed = spiderWalk(5, pattern('1324', [0, 0, 0, 0], { reverse: true }));
  expect(frets(reversed.slice(24, 28)), 'the B string, back: 4 2 3 1').toBe('4:8 4:6 4:7 4:5');
  expect(spiderWalk(5, pattern('1324', [0, 0, 0, 0], { mirror: true }))).toEqual(reversed);
  expect(spiderWalk(5, pattern('1324', [0, 0, 0, 0], { reverse: true, mirror: true }))).toEqual(plain);
});

test('two patterns play the same notes exactly when they are the same once switches that change nothing are off', () => {
  const byRun = new Map<string, string>();
  const byCode = new Map<string, string>();
  for (const each of EVERY_PATTERN) {
    const run = frets(spiderWalk(5, each));
    const code = patternCode(plainest(each));
    expect(byRun.get(run) ?? code, `${patternCode(each)}: one pattern for each run`).toBe(code);
    expect(byCode.get(code) ?? run, `${patternCode(each)}: one run for each pattern`).toBe(run);
    byRun.set(run, code);
    byCode.set(code, run);
  }
  // For each order, 7 shapes read the same both ways (one string among them): two of their four ways back are the other two.
  expect(byCode.size).toBe(EVERY_PATTERN.length - 24 * 7 * 2);
});

test('a pattern is kept as a word and read back as it was; a word it never writes is not read', () => {
  for (const each of EVERY_PATTERN) expect(readPattern(patternCode(each))).toEqual(each);
  expect(patternCode(simplePattern('1324')), 'one string, the same both ways: the order alone, as kept before patterns').toBe('1324');
  expect(patternCode(pattern('1234', [0, 1, 0, 1], { reverse: true, mirror: true }))).toBe('1234.0101rm');
  for (const word of ['1123', '12345', '5234', '1234.0000', '1234.1212', '1234.0104', '1234mr', '1234 ', 1234, null, undefined]) expect(readPattern(word), String(word)).toBeNull();
});

test('a finger moved to another string takes the shape with it, its lowest string the bottom row', () => {
  expect(withFingerOn([0, 0, 0, 0], 2, 3)).toEqual([0, 3, 0, 0]);
  expect(withFingerOn([0, 1, 1, 1], 1, 2), 'the index up past the rest: the rest are the lowest now').toEqual([1, 0, 0, 0]);
  expect(withFingerOn([0, 1, 0, 1], 4, 0)).toEqual([0, 1, 0, 0]);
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
  const fingers = spiderFingers(5, spiderWalk(5, simplePattern('1324')));
  expect(fingers.slice(0, 4)).toEqual([1, 3, 2, 4]);
  expect(fingers.slice(24, 28)).toEqual([1, 3, 2, 4]);
  const reversed = spiderFingers(5, spiderWalk(5, pattern('1324', [0, 1, 0, 1], { reverse: true })));
  expect(reversed.slice(20, 24), 'back up, reversed').toEqual([4, 2, 3, 1]);
});

test('the notes in view are the four of the group being played and the four of the next', () => {
  const shown = (now: number) => [...spiderWalk(5).keys()].filter((i) => inView(i, now));
  expect(shown(-1), 'before a run: the first two groups').toEqual([0, 1, 2, 3, 4, 5, 6, 7]);
  expect(shown(10)).toEqual([8, 9, 10, 11, 12, 13, 14, 15]);
  expect(shown(41), 'the last group: nothing after it').toEqual([40, 41, 42, 43]);
  expect(shown(Infinity), 'after a run: every note').toHaveLength(44);
});

test('a place played twice shows the note due there in front: the first, then the second as it comes up', () => {
  const walk = spiderWalk(5); // every place is played on the way up and again on the way back
  const first = walk.findIndex((p) => p.string === 0 && p.fret === 6);
  const second = walk.findIndex((p, i) => i > first && p.string === 0 && p.fret === 6); // the low E, fret 6, on the way back
  const before = stackDepths(walk, -1);
  expect([before[first], before[second]]).toEqual([0, 1]);
  const stringBefore = (Math.floor(second / 4) - 1) * 4; // the group before's first note: from there, the second is in view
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

test('across strings, where the next group comes back to a place of the one being played, the note due there is in front', () => {
  // Two strings, reversed: at the turn, the top group, then the strings below it, the fingers backwards.
  const walk = spiderWalk(5, pattern('1234', [0, 1, 0, 1], { reverse: true }));
  expect(frets(walk.slice(16, 24))).toBe('4:5 5:6 4:7 5:8 3:8 4:7 3:6 4:5');
  const pile = (now: number, notes: number[]) => notes.map((i) => stackDepths(walk, now)[i]);
  // The G string, fret 7, notes 18 and 21; fret 5, notes 16 and 23.
  expect(pile(15, [18, 21]), 'before the turn, the next group not yet in view').toEqual([0, 1]);
  expect(pile(17, [18, 21]), "the top group's still to play there: in front").toEqual([0, 1]);
  expect(pile(19, [18, 21]), "played, the next group's comes to the front").toEqual([-1, 0]);
  expect(pile(17, [16, 23]), "played, the next group's in front, its group still to come").toEqual([-1, 0]);
  expect(pile(22, [16, 23])).toEqual([-1, 0]);
});

test('each note is numbered by when it is played in its group: across the frets, 1 3 2 4 reads 1 3 2 4, and 1 4 2 3 reads 1 3 4 2', () => {
  const across = (order: FingerOrder) =>
    spiderWalk(5, simplePattern(order))
      .slice(0, 4)
      .map((place, i) => ({ fret: place.fret, order: orderInGroup(i) }))
      .toSorted((a, b) => a.fret - b.fret)
      .map((note) => note.order);
  expect(across('1324')).toEqual([1, 3, 2, 4]);
  expect(across('1423')).toEqual([1, 3, 4, 2]);
  expect(orderInGroup(24), 'the way back starts each group afresh').toBe(1);
});
