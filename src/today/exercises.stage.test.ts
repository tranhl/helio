/** The spider walk as Drills' stage shows it: its times across, its groups and notes, which notes on the neck are in view and in front, and the places a run played, counted (see exercises.ts). */
import { expect, test } from 'vitest';
import { inView, neckNotes, ONE_STRING, patternCode, placesOf, SHAPES, simplePattern, spiderRun, spiderWalk, stackDepths, tallyPlaces } from './exercises.ts';
import { STRING_NAMES } from '../learn/scale/scale.ts';
import { EVERY_PATTERN, frets, groupsOf, pattern, walk } from './testing/exercises.ts';
import type { Place } from '../learn/scale/scale.types.ts';
import type { FingerOrder, RunPass, TimedExercise, WalkNote } from './today.types.ts';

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
