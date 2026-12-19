/** The scale boxes: their notes in every pattern and key, the groups they're played in, and how the stage and the neck show them (see exercises.ts). */
import { expect, test } from 'vitest';
import { inView, neckNotes, SCALE_PATTERNS, scaleGroups, scaleHalves, scaleRun, stackDepths } from './exercises.ts';
import { BOX_NUMBERS, G_MAJOR, KEYS, degreeOf, midiAt } from '../learn/scale/scale.ts';
import { groupsOf } from './testing/exercises.ts';
import type { BoxNumber, Key } from '../learn/scale/scale.types.ts';
import type { ScalePattern, TimedExercise } from './today.types.ts';

/** A key, by its name. */
const keyNamed = (name: string): Key => KEYS.find((key) => key.name === name)!;
const B_FLAT = keyNamed('B♭');

const scale = (box: BoxNumber, pattern: ScalePattern, key: Key = G_MAJOR): TimedExercise => ({ kind: 'scale', box, pattern, key, notes: 'eighths' });

test('each scale pattern plays only the box, and starts and ends on its lowest note; straight, no note is played twice running, and in a pattern of groups the top note alone, at the turn', () => {
  for (const box of BOX_NUMBERS) {
    for (const pattern of SCALE_PATTERNS) {
      const run = scaleRun(box, pattern);
      const midis = run.map(midiAt);
      const lowest = Math.min(...midis);
      expect(midis.every((m) => degreeOf(m, G_MAJOR) > 0), `box ${box} ${pattern}: in G major`).toBe(true);
      expect(midis[0], `box ${box} ${pattern}: starts lowest`).toBe(lowest);
      expect(midis.at(-1), `box ${box} ${pattern}: ends lowest`).toBe(lowest);
      const again = midis.filter((m, i) => i > 0 && m === midis[i - 1]);
      expect(again, `box ${box} ${pattern}: the notes played twice running`).toEqual(pattern === 'straight' ? [] : [Math.max(...midis)]);
    }
  }
});

test('box 1 in threes goes 1 2 3, 2 3 4 … to the top, and down the same way', () => {
  const straight = scaleRun(1, 'straight');
  const notes = straight.slice(0, (straight.length + 1) / 2); // up, the top once
  const threes = scaleRun(1, 'threes');
  expect(threes.slice(0, 6)).toEqual([notes[0], notes[1], notes[2], notes[1], notes[2], notes[3]]);
  // Up: a group of three from each note but the top two; down the same, the top note played both ways.
  expect(threes).toHaveLength(2 * 3 * (notes.length - 2));
  expect(threes.slice(threes.length / 2 - 3, threes.length / 2 + 3), 'the turn: the top three up, then the same three down').toEqual([...notes.slice(-3), ...notes.slice(-3).toReversed()]);
  expect(scaleRun(1, 'thirds').slice(0, 4)).toEqual([notes[0], notes[2], notes[1], notes[3]]);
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

test('a scale is played in groups: each run of three or four notes, or each note and the one after next, every group whole and the top note played both ways; or each string, the top note once', () => {
  for (const key of [G_MAJOR, B_FLAT])
    for (const box of BOX_NUMBERS) {
      const straight = scaleRun(box, 'straight', key);
      const up = straight.slice(0, (straight.length + 1) / 2); // the box's notes, lowest to highest
      const n = up.length;
      for (const [pattern, size] of [['threes', 3], ['fours', 4], ['thirds', 2]] as const) {
        const groups = scaleGroups(box, pattern, key);
        const each = pattern === 'thirds' ? n - 2 : n - size + 1; // groups each way: one from each note but the top one, two or three
        expect(groups.map((group) => group.length), `box ${box} in ${key.name} ${pattern}: each group's notes`).toEqual(Array(2 * each).fill(size));
        expect(groups.flat(), `box ${box} in ${key.name} ${pattern}: the run`).toEqual(scaleRun(box, pattern, key));
        expect(groups[1], `box ${box} in ${key.name} ${pattern}: the second group`).toEqual(pattern === 'thirds' ? [up[1], up[3]] : up.slice(1, 1 + size));
        expect(groups[each], `box ${box} in ${key.name} ${pattern}: the first group down, from the top note the way up ended on`).toEqual(
          pattern === 'thirds' ? [up[n - 1], up[n - 3]] : up.slice(n - size).toReversed(),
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
        expect(down.flatMap((midi, i) => (midi === top ? [i] : [])), `${name}: which the way down starts on in a pattern of groups; straight, it isn't played again`).toEqual(pattern === 'straight' ? [] : [0]);
      }
  // Box 1 of G, straight: up its strings' 3 3 3 3 2 3 notes, then down from the high e's other two.
  const straight = scaleHalves(1, 'straight');
  expect(straight.passes.map(({ way, from, to, groups }) => `${way} ${from} to ${to}: ${groups.map((group) => group.notes.length).join(' ')}`)).toEqual([
    'up 2 to 5: 3 3 3 3 2 3',
    'down 2 to 5: 2 2 3 3 3 3',
  ]);
});

test('a scale’s squares say each note’s number in the scale, the same in every key, in the groups it is played in, and their titles its finger', () => {
  const notes = neckNotes(scale(1, 'straight'));
  expect(notes, 'a note for each note played').toHaveLength(scaleRun(1, 'straight').length);
  // Box 1 of G: the low E's F♯ G A, then the A string's B C D.
  expect(notes.slice(0, 6)).toEqual([
    { group: 0, label: '7', title: 'number 7 in the scale, index finger' },
    { group: 0, label: '1', title: 'number 1 in the scale, middle finger' },
    { group: 0, label: '2', title: 'number 2 in the scale, pinky' },
    { group: 1, label: '3', title: 'number 3 in the scale, index finger' },
    { group: 1, label: '4', title: 'number 4 in the scale, middle finger' },
    { group: 1, label: '5', title: 'number 5 in the scale, pinky' },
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
