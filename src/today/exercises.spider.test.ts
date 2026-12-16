/** The spider walk's notes, in place and up the neck: each finger order and shape, the ways back up, and a pattern kept as a word (see exercises.ts). */
import { expect, test } from 'vitest';
import { isTodays, ONE_STRING, patternCode, plainest, readPattern, SHAPES, simplePattern, spiderWalk, withFingerOn } from './exercises.ts';
import { ALL_SHAPES, EVERY_PATTERN, frets, ORDERS, pattern } from './testing/exercises.ts';
import type { Place } from '../learn/scale/scale.types.ts';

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

test('a finger moved to another string takes the shape with it, its lowest string the bottom row', () => {
  expect(withFingerOn([0, 0, 0, 0], 2, 3)).toEqual([0, 3, 0, 0]);
  expect(withFingerOn([0, 1, 1, 1], 1, 2), 'the index up past the rest: the rest are the lowest now').toEqual([1, 0, 0, 0]);
  expect(withFingerOn([0, 1, 0, 1], 4, 0)).toEqual([0, 1, 0, 0]);
});

test("Today's walk is an order Basic plays, the same both ways, in place: reversed, or up the neck, it's a walk of its own", () => {
  expect(isTodays(simplePattern('1324'))).toBe(true);
  expect(isTodays(pattern('1324', ONE_STRING, { reverse: true, mirror: true })), 'both, which plays it as on the way down').toBe(true);
  expect(isTodays(pattern('1324', ONE_STRING, { reverse: true }))).toBe(false);
  expect(isTodays(pattern('1324', ONE_STRING, { upTheNeck: true }))).toBe(false);
  expect(isTodays(pattern('1243', ONE_STRING)), 'an order Basic has no button for').toBe(false);
});
