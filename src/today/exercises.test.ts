import { expect, test } from 'vitest';
import {
  inView,
  isFingerOrder,
  isTodays,
  neckNotes,
  ONE_STRING,
  patternCode,
  placesOf,
  plainest,
  readPattern,
  SCALE_PATTERNS,
  scaleGroups,
  scaleHalves,
  scaleRun,
  SHAPES,
  simplePattern,
  spiderRun,
  spiderWalk,
  stackDepths,
  stageRun,
  tallyPlaces,
  withFingerOn,
} from './exercises.ts';
import { G_MAJOR, KEYS, STRING_NAMES, degreeOf, midiAt } from '../learn/scale/scale.ts';
import { BOX_NUMBERS } from '../learn/scale/scale.ts';
import type { BoxNumber, Key, Place } from '../learn/scale/scale.types.ts';
import type { FingerOrder, NoteValue, RunPass, ScalePattern, SpiderPattern, SpiderShape, StringUp, TimedExercise, WalkNote } from './today.types.ts';

const frets = (places: { string: number; fret: number }[]) => places.map((p) => `${p.string}:${p.fret}`).join(' ');

/** A key, by its name. */
const keyNamed = (name: string): Key => KEYS.find((key) => key.name === name)!;
const B_FLAT = keyNamed('B♭');

const walk = (fret: number, pattern: SpiderPattern, notes: NoteValue = 'eighths'): TimedExercise => ({ kind: 'spider', pattern, fret, notes });
const scale = (box: BoxNumber, pattern: ScalePattern, key: Key = G_MAJOR): TimedExercise => ({ kind: 'scale', box, pattern, key, notes: 'eighths' });
/** Each note's group, as the neck has it. */
const groupsOf = (exercise: TimedExercise) => neckNotes(exercise).map((note) => note.group);

/** Every finger order, and every shape (its lowest string 0). */
const ORDERS = Array.from({ length: 4321 - 1234 + 1 }, (_, i) => String(1234 + i)).filter(isFingerOrder);
const STRING_UPS: StringUp[] = [0, 1, 2, 3];
const ALL_SHAPES = STRING_UPS.flatMap((a) => STRING_UPS.flatMap((b) => STRING_UPS.flatMap((c) => STRING_UPS.map((d): SpiderShape => [a, b, c, d])))).filter(
  (shape) => Math.min(...shape) === 0,
);
const EVERY_PATTERN: SpiderPattern[] = ORDERS.flatMap((order) =>
  ALL_SHAPES.flatMap((strings) =>
    [false, true].flatMap((reverse) => [false, true].flatMap((mirror) => [false, true].map((upTheNeck) => ({ order, strings, reverse, mirror, upTheNeck })))),
  ),
);

const pattern = (order: FingerOrder, strings: SpiderShape, way: { reverse?: boolean; mirror?: boolean; upTheNeck?: boolean } = {}): SpiderPattern => ({
  order,
  strings,
  reverse: way.reverse ?? false,
  mirror: way.mirror ?? false,
  upTheNeck: way.upTheNeck ?? false,
});

/**
 * Groups of a walk from `fret` as tab, in finger numbers, the high e on top and the low E at
 * the bottom: each note three columns, the finger in the middle.
 */
function tab(walk: Place[], fret: number, groups: number[]) {
  return tabOf(walk, groups, (p) => `-${p.fret - fret + 1}-`);
}

/** Groups of a walk as tab, in frets, the high e on top: each note three columns, a dash then its fret, and a dash after each group. */
const fretTab = (walk: Place[], groups: number[]) => tabOf(walk, groups, (p) => `-${p.fret}`.padEnd(3, '-'), '-');

function tabOf(walk: Place[], groups: number[], note: (place: Place) => string, after = '') {
  const names = ['E', 'A', 'D', 'G', 'B', 'e'];
  return [5, 4, 3, 2, 1, 0]
    .map((string) => `${names[string]}|${groups.map((g) => walk.slice(4 * g, 4 * g + 4).map((p) => (p.string === string ? note(p) : '---')).join('') + after).join('|')}|`)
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

test('on one string, every order from every fret is once down and back: the same both ways, the walk Today plays, the high e once; reversed or mirrored, the high e both ways', () => {
  // Each string low E to high e in the order, then back: straight back from the B string in the order, or, played backwards when reversed or mirrored (not both), from the high e.
  const walk = (fret: number, order: string, backwards: boolean) => {
    const across = (strings: number[], fingers: string[]) => strings.flatMap((string) => fingers.map((finger) => ({ string, fret: fret + Number(finger) - 1 })));
    return [...across([0, 1, 2, 3, 4, 5], [...order]), ...(backwards ? across([5, 4, 3, 2, 1, 0], [...order].toReversed()) : across([4, 3, 2, 1, 0], [...order]))];
  };
  for (const order of ORDERS)
    for (let fret = 1; fret <= 9; fret++)
      for (const reverse of [false, true])
        for (const mirror of [false, true])
          expect(spiderWalk(fret, pattern(order, [0, 0, 0, 0], { reverse, mirror })), `${order}${reverse ? 'r' : ''}${mirror ? 'm' : ''} from fret ${fret}`).toEqual(
            walk(fret, order, reverse !== mirror),
          );
});

test('reversed on one string from fret 5: up to the high e, then the high e again backwards, and back down from it', () => {
  const reversed = spiderWalk(5, pattern('1234', [0, 0, 0, 0], { reverse: true }));
  expect(reversed, 'every string twice').toHaveLength(48);
  expect(tab(reversed, 5, [4, 5, 6, 7])).toBe(
    [
      'e|------------|-1--2--3--4-|-4--3--2--1-|------------|',
      'B|-1--2--3--4-|------------|------------|-4--3--2--1-|',
      'G|------------|------------|------------|------------|',
      'D|------------|------------|------------|------------|',
      'A|------------|------------|------------|------------|',
      'E|------------|------------|------------|------------|',
    ].join('\n'),
  );
  expect(frets(reversed.slice(0, 4)), 'from the low E').toBe('0:5 0:6 0:7 0:8');
  expect(frets(reversed.slice(-4)), 'back to it, backwards').toBe('0:8 0:7 0:6 0:5');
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
  // The same both ways, the low E's group is played once each time the walk comes back to it, as the top group is at the turn.
  const plain = spiderWalk(5, pattern('1234', [0, 1, 2, 3]));
  expect(plain.slice(20, 32), 'the second time down and back is the first again, from the A string').toEqual(plain.slice(4, 16));
});

test('where the way back plays the group otherwise, each end string is played both ways: at the top, and at the low E between times down and back', () => {
  // As many times down and back as the same both ways, each a group longer at each end.
  const notes = [48, 40, 64, 72];
  for (const strings of ALL_SHAPES)
    for (const way of [{ reverse: true }, { mirror: true }, { reverse: true, mirror: true }]) {
      const each = pattern('1234', strings, way);
      const { reverse, mirror } = plainest(each); // neither: reversed and mirrored where the shape reads the same both ways, which plays the walk as it goes down
      if (reverse || mirror) expect(spiderWalk(5, each), patternCode(each)).toHaveLength(notes[Math.max(...strings)]);
      else expect(spiderWalk(5, each), `${patternCode(each)}: the same both ways`).toEqual(spiderWalk(5, pattern('1234', strings)));
    }
  // The diagonal mirrored, back up to the low E: its group as on the way back, then again as on the way down, then down again from the A string.
  const walk = spiderWalk(5, pattern('1234', [0, 1, 2, 3], { mirror: true }));
  expect(tab(walk, 5, [4, 5, 6, 7])).toBe(
    [
      'e|------------|------------|------------|------------|',
      'B|----------1-|------------|------------|----------4-|',
      'G|-------2----|----------1-|----------4-|-------3----|',
      'D|----3-------|-------2----|-------3----|----2-------|',
      'A|-4----------|----3-------|----2-------|-1----------|',
      'E|------------|-4----------|-1----------|------------|',
    ].join('\n'),
  );
  expect(walk.slice(24, 48), 'the second time down and back is the first again, from the low E').toEqual(walk.slice(0, 24));
  expect(walk.slice(-4), 'the walk ends on the low E, as on the way back').toEqual(walk.slice(20, 24));
});

test('the diagonal mirrored: back up, each note keeps its string and the fingers run backwards', () => {
  const walk = spiderWalk(5, pattern('1234', [0, 1, 2, 3], { mirror: true }));
  expect(tab(walk, 5, [0, 1]), 'down').toBe(
    [
      'e|------------|------------|',
      'B|------------|----------4-|',
      'G|----------4-|-------3----|',
      'D|-------3----|----2-------|',
      'A|----2-------|-1----------|',
      'E|-1----------|------------|',
    ].join('\n'),
  );
  expect(tab(walk, 5, [4, 5]), 'back up').toBe(
    [
      'e|------------|------------|',
      'B|----------1-|------------|',
      'G|-------2----|----------1-|',
      'D|----3-------|-------2----|',
      'A|-4----------|----3-------|',
      'E|------------|-4----------|',
    ].join('\n'),
  );
});

test('the diagonal reversed: at the top, its group down then backwards; back up, each group is played backwards; reversed and mirrored, the fingers in order down the strings', () => {
  const reversed = spiderWalk(5, pattern('1234', [0, 1, 2, 3], { reverse: true }));
  expect(tab(reversed, 5, [2, 3]), 'the turn, the top group both ways').toBe(
    [
      'e|----------4-|-4----------|',
      'B|-------3----|----3-------|',
      'G|----2-------|-------2----|',
      'D|-1----------|----------1-|',
      'A|------------|------------|',
      'E|------------|------------|',
    ].join('\n'),
  );
  expect(tab(reversed, 5, [4, 5])).toBe(
    [
      'e|------------|------------|',
      'B|-4----------|------------|',
      'G|----3-------|-4----------|',
      'D|-------2----|----3-------|',
      'A|----------1-|-------2----|',
      'E|------------|----------1-|',
    ].join('\n'),
  );
  const both = spiderWalk(5, pattern('1234', [0, 1, 2, 3], { reverse: true, mirror: true }));
  expect(tab(both, 5, [4, 5])).toBe(
    [
      'e|------------|------------|',
      'B|-1----------|------------|',
      'G|----2-------|-1----------|',
      'D|-------3----|----2-------|',
      'A|----------4-|-------3----|',
      'E|------------|----------4-|',
    ].join('\n'),
  );
  expect(both.slice(0, 12), 'the way down is the same').toEqual(reversed.slice(0, 12));
});

test('on one string, reversing and mirroring play the same, and the two together play the walk as it goes down', () => {
  const plain = spiderWalk(5, simplePattern('1324'));
  const reversed = spiderWalk(5, pattern('1324', [0, 0, 0, 0], { reverse: true }));
  expect(frets(reversed.slice(24, 32)), 'the high e again, then the B string, back: 4 2 3 1').toBe('5:8 5:6 5:7 5:5 4:8 4:6 4:7 4:5');
  expect(spiderWalk(5, pattern('1324', [0, 0, 0, 0], { mirror: true }))).toEqual(reversed);
  expect(spiderWalk(5, pattern('1324', [0, 0, 0, 0], { reverse: true, mirror: true }))).toEqual(plain);
});

test('two patterns play the same notes exactly when they are the same once switches that change nothing are off, in place and up the neck', () => {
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
  // For each order, 7 shapes read the same both ways (one string among them): two of their four ways back are the other two, in place and up the neck.
  expect(byCode.size).toBe(EVERY_PATTERN.length - 24 * 7 * 2 * 2);
});

test('a pattern is kept as a word and read back as it was; a word it never writes is not read', () => {
  for (const each of EVERY_PATTERN) expect(readPattern(patternCode(each))).toEqual(each);
  expect(patternCode(simplePattern('1324')), 'one string, the same both ways: the order alone, as kept before patterns').toBe('1324');
  expect(patternCode(pattern('1234', [0, 1, 0, 1], { reverse: true, mirror: true }))).toBe('1234.0101rm');
  expect(patternCode(pattern('1324', ONE_STRING, { upTheNeck: true })), 'up the neck: u, last').toBe('1324u');
  expect(patternCode(pattern('1234', [0, 1, 2, 3], { reverse: true, mirror: true, upTheNeck: true }))).toBe('1234.0123rmu');
  expect(readPattern('1324.0101rm'), 'kept before the walk went up the neck: in place').toEqual(pattern('1324', [0, 1, 0, 1], { reverse: true, mirror: true }));
  for (const word of ['1123', '12345', '5234', '1234.0000', '1234.1212', '1234.0104', '1234mr', '1234ur', '1234uu', '1234U', '1234 ', 1234, null, undefined])
    expect(readPattern(word), String(word)).toBeNull();
  // Words with c and a string at the end, kept by a version of the walk never committed, may still be in a browser: they read as nothing.
  for (const word of ['1234c0', '1324c5', '1324.0101c4', '1234.0123c2', '1234rc0']) expect(readPattern(word), word).toBeNull();
});

/** Each group's frets, in the order played. */
const groupFrets = (places: Place[]) => Array.from({ length: places.length / 4 }, (_, g) => places.slice(4 * g, 4 * g + 4).map((p) => p.fret).join(' '));
/** A string's groups in a walk, in the order played: on one string, one each time across. */
const onString = (walk: Place[], string: number) => groupFrets(walk.filter((p) => p.string === string));

test('up the neck from fret 5 in 1 2 3 4, reversed: down the strings, back with the hand a fret higher, down again a fret higher still, till the pinky is on 12; each string 5 6 7 8, 9 8 7 6, 7 8 9 10', () => {
  const walk = spiderWalk(5, pattern('1234', ONE_STRING, { reverse: true, upTheNeck: true }));
  expect(walk, 'across five times, each string once each time').toHaveLength(120);
  for (const string of [0, 1, 2, 3, 4, 5]) expect(onString(walk, string), `string ${string}`).toEqual(['5 6 7 8', '9 8 7 6', '7 8 9 10', '11 10 9 8', '9 10 11 12']);
  expect(fretTab(walk, [4, 5, 6, 7]), 'at the high e, the hand on 5 down, then on 6 back: the high e both times across').toBe(
    [
      'e|-------------|-5--6--7--8--|-9--8--7--6--|-------------|',
      'B|-5--6--7--8--|-------------|-------------|-9--8--7--6--|',
      'G|-------------|-------------|-------------|-------------|',
      'D|-------------|-------------|-------------|-------------|',
      'A|-------------|-------------|-------------|-------------|',
      'E|-------------|-------------|-------------|-------------|',
    ].join('\n'),
  );
  expect(fretTab(walk, [10, 11, 12, 13]), 'at the low E, the hand on 6 back, then on 7 down').toBe(
    [
      'e|-------------|-------------|-------------|-------------|',
      'B|-------------|-------------|-------------|-------------|',
      'G|-------------|-------------|-------------|-------------|',
      'D|-------------|-------------|-------------|-------------|',
      'A|-9--8--7--6--|-------------|-------------|-7--8--9--10-|',
      'E|-------------|-9--8--7--6--|-7--8--9--10-|-------------|',
    ].join('\n'),
  );
  expect(frets(walk.slice(-4)), 'the run ends where the last time across does, on the high e, the pinky on 12').toBe('5:9 5:10 5:11 5:12');
  // The same both ways, the way back is the way down a fret higher: still both times across at each end.
  const plain = spiderWalk(5, pattern('1234', ONE_STRING, { upTheNeck: true }));
  expect(plain).toHaveLength(120);
  for (const string of [0, 1, 2, 3, 4, 5]) expect(onString(plain, string), `string ${string}`).toEqual(['5 6 7 8', '6 7 8 9', '7 8 9 10', '8 9 10 11', '9 10 11 12']);
});

test('up the neck on one string, every order from every fret 1 to 8: across once for each fret the index finger is on, to the 9th, each way back in the order or, reversed or mirrored (not both), backwards', () => {
  // Down the strings in the order with the hand on the fret picked, then back a fret higher, and so on.
  const walk = (fret: number, order: string, backwards: boolean) =>
    Array.from({ length: 9 - fret + 1 }, (_, k) => {
      const fingers = k % 2 && backwards ? [...order].toReversed() : [...order];
      return (k % 2 ? [5, 4, 3, 2, 1, 0] : [0, 1, 2, 3, 4, 5]).flatMap((string) => fingers.map((finger) => ({ string, fret: fret + k + Number(finger) - 1 })));
    }).flat();
  for (const order of ORDERS)
    for (let fret = 1; fret <= 8; fret++)
      for (const reverse of [false, true])
        for (const mirror of [false, true])
          expect(spiderWalk(fret, pattern(order, ONE_STRING, { reverse, mirror, upTheNeck: true })), `${order}${reverse ? 'r' : ''}${mirror ? 'm' : ''} from fret ${fret}`).toEqual(
            walk(fret, order, reverse !== mirror),
          );
  expect(spiderWalk(1, pattern('1234', ONE_STRING, { upTheNeck: true })), 'from fret 1, nine times across').toHaveLength(216);
});

test('up the neck, a shape across strings goes across once each time, from the low E till its top string is the high e, and never round again; the diagonal reversed at the turn', () => {
  // From fret 5, five times across: six groups each on one string, five on two, four skipping a string, three on the diagonal.
  const notes = [120, 100, 80, 60];
  for (const [i, { name, strings }] of SHAPES.entries()) expect(spiderWalk(5, pattern('1234', strings, { upTheNeck: true })), name).toHaveLength(notes[i]);
  const diagonal = spiderWalk(5, pattern('1234', [0, 1, 2, 3], { reverse: true, upTheNeck: true }));
  expect(fretTab(diagonal, [2, 3, 4, 5, 6]), 'the top group down on 5, back on 6 backwards, to the low E, then down on 7').toBe(
    [
      'e|----------8--|-9-----------|-------------|-------------|-------------|',
      'B|-------7-----|----8--------|-9-----------|-------------|-------------|',
      'G|----6--------|-------7-----|----8--------|-9-----------|----------10-|',
      'D|-5-----------|----------6--|-------7-----|----8--------|-------9-----|',
      'A|-------------|-------------|----------6--|-------7-----|----8--------|',
      'E|-------------|-------------|-------------|----------6--|-7-----------|',
    ].join('\n'),
  );
});

test('up the neck, a place is played by up to four times across: the note due there in front, the rest behind it in the order played', () => {
  const exercise = walk(1, pattern('1234', ONE_STRING, { upTheNeck: true }));
  const walked = placesOf(exercise);
  const groups = groupsOf(exercise);
  // The low E's 4th fret: down with the hand on 1, back on 2, down on 3, back on 4.
  const at = walked.flatMap((p, i) => (p.string === 0 && p.fret === 4 ? [i] : []));
  expect(at).toEqual([3, 46, 49, 92]);
  const pile = (now: number) => at.map((i) => stackDepths(walked, now, groups)[i]);
  expect(pile(-1), 'before a run: the first in front').toEqual([0, 1, 2, 3]);
  expect(pile(36), 'back on the D string: the next time there not yet in view, the one played in front').toEqual([0, 1, 2, 3]);
  expect(pile(40), 'on the A string: the low E back in view, its note in front').toEqual([-1, 0, 1, 2]);
  expect(pile(47), 'played back on the low E: the time down after it in view, in front').toEqual([-2, -1, 0, 1]);
  expect(pile(Infinity), 'after a run: the last').toEqual([-3, -2, -1, 0]);
});

/** A time across as its notes, each its string's name and its fret, a group's four together: "down 5: E5 E6 E7 E8 | A5 …". */
const passPlaces = ({ way, from, groups }: RunPass) => `${way} ${from}: ${groups.map((group) => group.notes.map((n) => `${STRING_NAMES[n.string]}${n.fret}`).join(' ')).join(' | ')}`;
/** A time across as its notes' fingers, then when each is played in its group: "4321 1234 | …". */
const passFingers = ({ groups }: RunPass<WalkNote>) => groups.map((group) => `${group.notes.map((n) => n.finger).join('')} ${group.notes.map((n) => n.order).join('')}`).join(' | ');

test('the walk as its stage reads it, note by note: up the neck from fret 5 reversed, five times across, each its way, the index finger on a fret higher each time, six groups of four', () => {
  const run = spiderRun(5, pattern('1234', ONE_STRING, { reverse: true, upTheNeck: true }));
  const along = (frets: number[]) => ['E', 'A', 'D', 'G', 'B', 'e'].map((name) => frets.map((fret) => `${name}${fret}`).join(' '));
  const back = (frets: number[]) => along(frets).toReversed().join(' | ');
  expect(run.passes.map(passPlaces)).toEqual([
    `down 5: ${along([5, 6, 7, 8]).join(' | ')}`,
    `back 6: ${back([9, 8, 7, 6])}`,
    `down 7: ${along([7, 8, 9, 10]).join(' | ')}`,
    `back 8: ${back([11, 10, 9, 8])}`,
    `down 9: ${along([9, 10, 11, 12]).join(' | ')}`,
  ]);
  expect(passPlaces(run.passes[1]).slice(0, 20), 'back from the high e: it ends the first time across and starts the second').toBe('back 6: e9 e8 e7 e6 ');
  const down = Array(6).fill('1234 1234').join(' | ');
  const reversed = Array(6).fill('4321 1234').join(' | ');
  expect(run.passes.map(passFingers), 'down in the order; back, reversed, the pinky first; each numbered 1 to 4 as played').toEqual([down, reversed, down, reversed, down]);
  expect(run.notes, 'the run, note by note').toHaveLength(120);
  expect(run.notes.slice(45, 49), 'note 47 of 120 the third of the last group back, the turn two notes off').toEqual([
    { string: 0, fret: 8, finger: 3, order: 2, i: 45, group: 11, pass: 1 },
    { string: 0, fret: 7, finger: 2, order: 3, i: 46, group: 11, pass: 1 },
    { string: 0, fret: 6, finger: 1, order: 4, i: 47, group: 11, pass: 1 },
    { string: 0, fret: 7, finger: 1, order: 1, i: 48, group: 12, pass: 2 },
  ]);
  expect(spiderRun(1, pattern('1234', ONE_STRING, { upTheNeck: true })).passes.map((pass) => pass.from), 'from fret 1, nine times across, to the index on 9').toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9]);
});

test('in place, every time across is on the frets the walk starts on; a group the way back plays as the way down did is in the time across that gets there first', () => {
  const plain = spiderRun(5, simplePattern('1324'));
  expect(plain.passes.map(passPlaces), 'the high e once, at the end of the way down').toEqual([
    'down 5: E5 E7 E6 E8 | A5 A7 A6 A8 | D5 D7 D6 D8 | G5 G7 G6 G8 | B5 B7 B6 B8 | e5 e7 e6 e8',
    'back 5: B5 B7 B6 B8 | G5 G7 G6 G8 | D5 D7 D6 D8 | A5 A7 A6 A8 | E5 E7 E6 E8',
  ]);
  expect(plain.passes.map(passFingers)[1], 'back in the order, numbered as played').toBe(Array(5).fill('1324 1234').join(' | '));
  const reversed = spiderRun(5, pattern('1324', ONE_STRING, { reverse: true }));
  expect(reversed.passes.map((pass) => pass.groups.length), 'reversed, the high e both ways: six groups each time across').toEqual([6, 6]);
  expect(passPlaces(reversed.passes[1]).slice(0, 19)).toBe('back 5: e8 e6 e7 e5');
  // The diagonal goes down and back three times: the group at each end once, where the way back plays it as the way down does.
  const diagonal = spiderRun(5, pattern('1234', [0, 1, 2, 3]));
  expect(diagonal.passes.map((pass) => `${pass.way} ${pass.from} ${pass.groups.length}`)).toEqual(['down 5 3', 'back 5 2', 'down 5 2', 'back 5 2', 'down 5 2', 'back 5 2']);
  expect(passPlaces(diagonal.passes[1]), 'back from the group under the top').toBe('back 5: A5 D6 G7 B8 | E5 A6 D7 G8');
  expect(passPlaces(diagonal.passes[2]), 'down from the group over the low E').toBe('down 5: A5 D6 G7 B8 | D5 G6 B7 e8');
});

test('every walk, in place and up the neck: its times across hold its groups and its groups its notes, each once and in the order played, each note on its finger’s fret in its time across, and the walk’s places are the notes’', () => {
  const faults: string[] = [];
  for (const each of EVERY_PATTERN) {
    const fret = each.upTheNeck ? 4 : 5;
    const run = spiderRun(fret, each);
    const code = patternCode(each);
    const groups = run.passes.flatMap((pass) => pass.groups);
    const notes = groups.flatMap((group) => group.notes);
    if (groups.length !== run.groups.length || groups.some((group, g) => group !== run.groups[g] || group.i !== g)) faults.push(`${code}: groups`);
    if (notes.length !== run.notes.length || notes.some((note, i) => note !== run.notes[i] || note.i !== i)) faults.push(`${code}: notes`);
    for (const pass of run.passes)
      for (const group of pass.groups)
        for (const [k, note] of group.notes.entries())
          if (note.group !== group.i || note.pass !== pass.i || note.order !== k + 1 || note.fret !== pass.from + note.finger - 1) faults.push(`${code}: note ${note.i}`);
    if (run.passes.some((pass, p) => pass.i !== p || pass.way !== (p % 2 ? 'back' : 'down') || pass.from !== (each.upTheNeck ? fret + p : fret) || pass.to !== pass.from + 3)) faults.push(`${code}: passes`);
    if (frets(run.notes) !== frets(spiderWalk(fret, each))) faults.push(`${code}: places`);
  }
  expect(faults).toEqual([]);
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

test('each note of the spider walk is played by the finger for its fret, both ways, and its square says which and when it is played in its group', () => {
  const said = (exercise: TimedExercise) => neckNotes(exercise).map((note) => note.title);
  const plain = said(walk(5, simplePattern('1324')));
  const inOrder = ['finger 1, played 1 of 4', 'finger 3, played 2 of 4', 'finger 2, played 3 of 4', 'finger 4, played 4 of 4'];
  expect(plain.slice(0, 4)).toEqual(inOrder);
  expect(plain.slice(24, 28)).toEqual(inOrder);
  const reversed = said(walk(5, pattern('1324', [0, 1, 0, 1], { reverse: true })));
  expect(reversed.slice(20, 24), 'back up, reversed').toEqual(['finger 4, played 1 of 4', 'finger 2, played 2 of 4', 'finger 3, played 3 of 4', 'finger 1, played 4 of 4']);
  const upTheNeck = said(walk(5, pattern('1234', ONE_STRING, { reverse: true, upTheNeck: true })));
  expect(upTheNeck.slice(24, 28), 'up the neck, back with the hand a fret higher, reversed').toEqual([
    'finger 4, played 1 of 4',
    'finger 3, played 2 of 4',
    'finger 2, played 3 of 4',
    'finger 1, played 4 of 4',
  ]);
  expect(upTheNeck.slice(-4), 'the last time across, the index on 9').toEqual(['finger 1, played 1 of 4', 'finger 2, played 2 of 4', 'finger 3, played 3 of 4', 'finger 4, played 4 of 4']);
});

test("Today's walk is an order Basic plays, the same both ways, in place: reversed, or up the neck, it's a walk of its own", () => {
  expect(isTodays(simplePattern('1324'))).toBe(true);
  expect(isTodays(pattern('1324', ONE_STRING, { reverse: true, mirror: true })), 'both, which plays it as on the way down').toBe(true);
  expect(isTodays(pattern('1324', ONE_STRING, { reverse: true }))).toBe(false);
  expect(isTodays(pattern('1324', ONE_STRING, { upTheNeck: true }))).toBe(false);
  expect(isTodays(pattern('1243', ONE_STRING)), 'an order Basic has no button for').toBe(false);
});

test('the spider walk is played in groups of four, and its neck has a note for each of its notes', () => {
  for (const strings of [SHAPES[0].strings, SHAPES[3].strings]) {
    const exercise = walk(5, pattern('2413', strings, { mirror: true }));
    const groups = groupsOf(exercise);
    expect(groups, strings.join('')).toHaveLength(placesOf(exercise).length);
    expect(groups, strings.join('')).toEqual(placesOf(exercise).map((_, i) => Math.floor(i / 4)));
  }
});

test('the notes in view are the four of the group being played and the four of the next', () => {
  const groups = groupsOf(walk(5, simplePattern('1234')));
  const shown = (now: number) => [...spiderWalk(5).keys()].filter((i) => inView(i, now, groups));
  expect(shown(-1), 'before a run: the first two groups').toEqual([0, 1, 2, 3, 4, 5, 6, 7]);
  expect(shown(10)).toEqual([8, 9, 10, 11, 12, 13, 14, 15]);
  expect(shown(41), 'the last group: nothing after it').toEqual([40, 41, 42, 43]);
  expect(shown(Infinity), 'after a run: every note').toHaveLength(44);
});

test('a place played twice shows the note due there in front: the first, then the second as it comes up', () => {
  const walked = spiderWalk(5); // every place is played on the way up and again on the way back
  const groups = groupsOf(walk(5, simplePattern('1234')));
  const first = walked.findIndex((p) => p.string === 0 && p.fret === 6);
  const second = walked.findIndex((p, i) => i > first && p.string === 0 && p.fret === 6); // the low E, fret 6, on the way back
  const before = stackDepths(walked, -1, groups);
  expect([before[first], before[second]]).toEqual([0, 1]);
  const stringBefore = (Math.floor(second / 4) - 1) * 4; // the group before's first note: from there, the second is in view
  expect(stackDepths(walked, stringBefore - 1, groups)[second], 'not in view yet').toBe(1);
  const coming = stackDepths(walked, stringBefore, groups);
  expect([coming[first], coming[second]]).toEqual([-1, 0]);
  const after = stackDepths(walked, Infinity, groups);
  expect([after[first], after[second]]).toEqual([-1, 0]);
});

test('where both notes at a place are in view, the sooner is in front', () => {
  // Four notes up a string and straight back down it: the way back is the next four, in view.
  const walked = [5, 6, 7, 8, 8, 7, 6, 5].map((fret) => ({ string: 5, fret }));
  const groups = [0, 0, 0, 0, 1, 1, 1, 1];
  const first = walked.findIndex((p) => p.fret === 8);
  const second = walked.findIndex((p, i) => i > first && p.fret === 8);
  expect(inView(second, first, groups), 'both in view').toBe(true);
  const depths = stackDepths(walked, first - 1, groups);
  expect([depths[first], depths[second]]).toEqual([0, 1]);
  const played = stackDepths(walked, first + 1, groups);
  expect([played[first], played[second]]).toEqual([-1, 0]);
});

test('across strings, where the next group comes back to a place of the one being played, the note due there is in front', () => {
  // Two strings, reversed: at the turn, the top group, then the top group backwards, on the same places.
  const twoStrings = walk(5, pattern('1234', [0, 1, 0, 1], { reverse: true }));
  const walked = placesOf(twoStrings);
  const groups = groupsOf(twoStrings);
  expect(frets(walked.slice(16, 24))).toBe('4:5 5:6 4:7 5:8 5:8 4:7 5:6 4:5');
  const pile = (now: number, notes: number[]) => notes.map((i) => stackDepths(walked, now, groups)[i]);
  // The B string, fret 7, notes 18 and 21; fret 5, notes 16 and 23.
  expect(pile(15, [18, 21]), 'before the turn, the next group not yet in view').toEqual([0, 1]);
  expect(pile(17, [18, 21]), "the top group's still to play there: in front").toEqual([0, 1]);
  expect(pile(19, [18, 21]), "played, the next group's comes to the front").toEqual([-1, 0]);
  expect(pile(17, [16, 23]), "played, the next group's in front, its group still to come").toEqual([-1, 0]);
  expect(pile(22, [16, 23])).toEqual([-1, 0]);
  // The high e, fret 8, played twice running at the turn: notes 19 and 20.
  expect(pile(19, [19, 20]), 'the first to play there in front').toEqual([0, 1]);
  expect(pile(20, [19, 20]), 'then the second').toEqual([-1, 0]);
});

test('each note is numbered by when it is played in its group: across the frets, 1 3 2 4 reads 1 3 2 4, and 1 4 2 3 reads 1 3 4 2', () => {
  const across = (order: FingerOrder) => {
    const exercise = walk(5, simplePattern(order));
    const labels = neckNotes(exercise).map((note) => note.label);
    return placesOf(exercise)
      .slice(0, 4)
      .map((place, i) => ({ fret: place.fret, label: labels[i] }))
      .toSorted((a, b) => a.fret - b.fret)
      .map((note) => note.label);
  };
  expect(across('1324')).toEqual(['1', '3', '2', '4']);
  expect(across('1423')).toEqual(['1', '3', '4', '2']);
  expect(neckNotes(walk(5, simplePattern('1234')))[24].label, 'the way back starts each group afresh').toBe('1');
});

test('a box in another key is G major’s box slid along the neck, its lowest fret 1 to 12, every note in the key', () => {
  const slid = (box: BoxNumber, pattern: ScalePattern, by: number) => scaleRun(box, pattern).map((place) => ({ ...place, fret: place.fret + by }));
  expect(scaleRun(1, 'thirds', B_FLAT), 'box 1 in B♭: three frets up').toEqual(slid(1, 'thirds', 3));
  expect(scaleRun(5, 'straight', keyNamed('A')), 'box 5 in A: two frets up would start past the 12th, so ten down').toEqual(slid(5, 'straight', -10));
  expect(scaleRun(2, 'fours', G_MAJOR)).toEqual(scaleRun(2, 'fours'));
  for (const key of KEYS)
    for (const box of BOX_NUMBERS) {
      const run = scaleRun(box, 'straight', key);
      expect(run.every((place) => degreeOf(midiAt(place), key) > 0), `box ${box} in ${key.name}`).toBe(true);
      expect(Math.min(...run.map((place) => place.fret)), `box ${box} in ${key.name}: its lowest fret`).toBeGreaterThanOrEqual(1);
      expect(Math.min(...run.map((place) => place.fret)), `box ${box} in ${key.name}: its lowest fret`).toBeLessThanOrEqual(12);
    }
});

test('a scale is played in groups: each run of three or four notes, each note and the one after next, or each string; the top note once, the first group down a note shorter', () => {
  for (const key of [G_MAJOR, B_FLAT])
    for (const box of BOX_NUMBERS) {
      const straight = scaleRun(box, 'straight', key);
      const up = straight.slice(0, (straight.length + 1) / 2); // the box's notes, lowest to highest
      const n = up.length;
      for (const [pattern, size] of [['threes', 3], ['fours', 4], ['thirds', 2]] as const) {
        const groups = scaleGroups(box, pattern, key);
        const each = pattern === 'thirds' ? n - 2 : n - size + 1; // groups each way: one from each note but the top one, two or three
        expect(groups.map((group) => group.length), `box ${box} in ${key.name} ${pattern}: each group's notes`).toEqual([...Array(each).fill(size), size - 1, ...Array(each - 1).fill(size)]);
        expect(groups.flat(), `box ${box} in ${key.name} ${pattern}: the run`).toEqual(scaleRun(box, pattern, key));
        expect(groups[1], `box ${box} in ${key.name} ${pattern}: the second group`).toEqual(pattern === 'thirds' ? [up[1], up[3]] : up.slice(1, 1 + size));
        expect(groups[each], `box ${box} in ${key.name} ${pattern}: the first group down, its top note played at the end of the way up`).toEqual(
          pattern === 'thirds' ? [up[n - 3]] : up.slice(n - size, n - 1).toReversed(),
        );
      }
      const strings = scaleGroups(box, 'straight', key);
      expect(strings.flat(), `box ${box} in ${key.name} straight: the run`).toEqual(straight);
      expect(strings.every((group) => group.every((place) => place.string === group[0].string)), `box ${box} in ${key.name} straight: a string a group`).toBe(true);
      expect(strings.map((group) => group[0].string), `box ${box} in ${key.name} straight: up the strings, the high e twice, and back`).toEqual([0, 1, 2, 3, 4, 5, 5, 4, 3, 2, 1, 0]);
    }
  // Box 1's strings have 3 3 3 3 2 3 notes: the high e's way down a note shorter.
  expect(scaleGroups(1, 'straight').map((group) => group.length)).toEqual([3, 3, 3, 3, 2, 3, 2, 2, 3, 3, 3, 3]);
});

test('a scale as its stage reads it: its way up, then its way down, each named for its way and the box’s frets, in the groups it is played in; the top note the way up’s last', () => {
  for (const key of [G_MAJOR, B_FLAT])
    for (const box of BOX_NUMBERS)
      for (const pattern of SCALE_PATTERNS) {
        const run = scaleHalves(box, pattern, key);
        const name = `box ${box} in ${key.name} ${pattern}`;
        const frets = scaleRun(box, pattern, key).map((place) => place.fret);
        const [from, to] = [Math.min(...frets), Math.max(...frets)];
        expect(
          run.passes.map(({ i, way, from, to }) => ({ i, way, from, to })),
          `${name}: up, then down, each on the box's frets`,
        ).toEqual([
          { i: 0, way: 'up', from, to },
          { i: 1, way: 'down', from, to },
        ]);
        expect(
          run.groups.map((group) => group.notes.map(({ string, fret }) => ({ string, fret }))),
          `${name}: the groups it's played in`,
        ).toEqual(scaleGroups(box, pattern, key));
        expect(
          run.passes.flatMap((pass) => pass.groups),
          `${name}: each group once, in its half and in the run alike`,
        ).toEqual(run.groups);
        const placed = run.notes.every(
          (note, i) => note.i === i && run.groups[note.group].notes.includes(note) && run.passes[note.pass].groups.includes(run.groups[note.group]),
        );
        expect(placed, `${name}: each note once, in order, in its group and its half`).toBe(true);
        const [up, down] = run.passes.map((pass) => pass.groups.flatMap((group) => group.notes.map(midiAt)));
        const top = Math.max(...up, ...down);
        expect(up.at(-1), `${name}: the way up ends on the top note`).toBe(top);
        expect(Math.max(...down), `${name}: which the way down doesn't play again`).toBeLessThan(top);
      }
  // Box 1 of G, straight: up its strings' 3 3 3 3 2 3 notes, then down from the high e's other two.
  const straight = scaleHalves(1, 'straight');
  expect(straight.passes.map(({ way, from, to, groups }) => `${way} ${from} to ${to}: ${groups.map((group) => group.notes.length).join(' ')}`)).toEqual([
    'up 2 to 5: 3 3 3 3 2 3',
    'down 2 to 5: 2 2 3 3 3 3',
  ]);
  expect(stageRun(scale(1, 'threes')), "a scale on the stage, as scaleHalves builds it").toEqual(scaleHalves(1, 'threes'));
  expect(stageRun(walk(5, simplePattern('1234'))), 'the walk, as spiderRun does').toEqual(spiderRun(5, simplePattern('1234')));
});

test('a scale’s squares say each note’s number in the scale, the same in every key, in the groups it is played in', () => {
  const notes = neckNotes(scale(1, 'straight'));
  expect(notes, 'a note for each note played').toHaveLength(scaleRun(1, 'straight').length);
  // Box 1 of G: the low E's F♯ G A, then the A string's B C D.
  expect(notes.slice(0, 6)).toEqual([
    { group: 0, label: '7', title: 'number 7 in the scale' },
    { group: 0, label: '1', title: 'number 1 in the scale' },
    { group: 0, label: '2', title: 'number 2 in the scale' },
    { group: 1, label: '3', title: 'number 3 in the scale' },
    { group: 1, label: '4', title: 'number 4 in the scale' },
    { group: 1, label: '5', title: 'number 5 in the scale' },
  ]);
  for (const pattern of SCALE_PATTERNS) {
    expect(neckNotes(scale(1, pattern, B_FLAT)), `${pattern}: B♭'s box 1, three frets up, the same numbers`).toEqual(neckNotes(scale(1, pattern)));
    expect(groupsOf(scale(3, pattern)), `${pattern}: each note's group`).toEqual(scaleGroups(3, pattern).flatMap((group, g) => group.map(() => g)));
  }
});

test('in a scale, the notes in view are those of the group being played and the next: straight, the string being played and the next, the high e twice at the turn', () => {
  const groups = groupsOf(scale(1, 'straight'));
  const shown = (now: number) => [...groups.keys()].filter((i) => inView(i, now, groups));
  // Box 1, straight: up the low E (notes 0 to 2), A (3 to 5), D (6 to 8), G (9 to 11), B (12, 13) and high e (14 to 16), then down from the high e (17, 18).
  expect(shown(-1), 'before a run: the low E and the A string').toEqual([0, 1, 2, 3, 4, 5]);
  expect(shown(7), 'the D string and the G').toEqual([6, 7, 8, 9, 10, 11]);
  expect(shown(15), 'the high e on the way up, and on the way down').toEqual([14, 15, 16, 17, 18]);
  expect(shown(Infinity), 'after a run: every note').toHaveLength(33);
  // In threes, the next group starts a note on: the three notes of the group being played, and the three of the next.
  const threes = groupsOf(scale(1, 'threes'));
  expect([...threes.keys()].filter((i) => inView(i, 4, threes)), 'the second group, and the third').toEqual([3, 4, 5, 6, 7, 8]);
});

test('in a scale, a place played on the way up and again on the way down shows the note due there in front once its group is in view', () => {
  const run = scaleRun(1, 'straight');
  const groups = groupsOf(scale(1, 'straight'));
  const twice = (string: number, fret: number) => run.flatMap((place, i) => (place.string === string && place.fret === fret ? [i] : []));
  const pile = (now: number, notes: number[]) => notes.map((i) => stackDepths(run, now, groups)[i]);
  // The high e, fret 3: up as note 15, down as note 17, a string a group.
  expect(twice(5, 3)).toEqual([15, 17]);
  expect(pile(-1, [15, 17])).toEqual([0, 1]);
  expect(pile(12, [15, 17]), 'on the B string: the way down not in view yet').toEqual([0, 1]);
  expect(pile(14, [15, 17]), 'on the high e, the way down in view, the way up still to play').toEqual([0, 1]);
  expect(pile(16, [15, 17]), 'played: the way down in front').toEqual([-1, 0]);
  // The low E, fret 3: notes 1 and 31; the low E's way down comes in view on the A string's.
  expect(twice(0, 3)).toEqual([1, 31]);
  expect(pile(26, [1, 31]), 'on the D string down').toEqual([0, 1]);
  expect(pile(27, [1, 31]), 'on the A string down').toEqual([-1, 0]);
  expect(pile(Infinity, [1, 31])).toEqual([-1, 0]);
});

test("once a run is over, each place it played is counted: how many notes there, how many weren't right and in time, and the worst of those", () => {
  const places: Place[] = [
    { string: 0, fret: 5 },
    { string: 0, fret: 6 },
    { string: 0, fret: 5 },
    { string: 1, fret: 5 },
    { string: 0, fret: 5 },
    { string: 0, fret: 6 },
  ];
  const tally = tallyPlaces(places, ['tight', 'late', 'close', 'close', 'missed', 'early']);
  expect(Object.fromEntries(tally)).toEqual({
    '0:5': { played: 3, off: 1, worst: 'missed' },
    '0:6': { played: 2, off: 2, worst: 'late' },
    '1:5': { played: 1, off: 0, worst: 'close' },
  });
});
