/** A Drills exercise played several times through: the join each kind plays, the notes it comes to, the neck's share of it, and the picks' repeats read back (see repeats.ts). */
import { expect, test } from 'vitest';
import { MAX_REPEATS, neckSpan, readRepeats, repeatRun, timesThrough } from './repeats.ts';
import { keptPicks, sanitizePicks } from './drills.ts';
import { neckNotes, placesOf, SCALE_PATTERNS, ONE_STRING, scaleHalves, simplePattern, spiderRun } from '../today/exercises.ts';
import { ladderKey } from '../today/plan.ts';
import { BOX_NUMBERS, G_MAJOR, KEYS, STRING_NAMES } from '../learn/scale/scale.ts';
import { EVERY_PATTERN, frets, pattern, walk } from '../today/testing/exercises.ts';
import type { DrillExercise } from './drills.types.ts';
import type { Place } from '../learn/scale/scale.types.ts';
import type { ScalePattern, StageRun } from '../today/today.types.ts';

const B_FLAT = KEYS.find((key) => key.name === 'B♭')!;
const scale = (box: 1 | 2 | 3 | 4 | 5, way: ScalePattern, key = G_MAJOR): DrillExercise => ({ kind: 'scale', box, pattern: way, key, notes: 'eighths' });
const named = ({ string, fret }: Place) => `${STRING_NAMES[string]}${fret}`;
/** A stretch of a run's notes, by name: "E5 E6 E7 E8". */
const notesOf = (run: StageRun, from: number, to: number) => run.notes.slice(from, to).map(named).join(' ');
/** Where a run strikes a note twice running, by the second's place in the run. */
const twice = (run: StageRun) => run.notes.flatMap((note, i) => (i && named(run.notes[i - 1]) === named(note) ? [i] : []));
/** Each time through's first note, by its place in the run. */
const starts = (run: StageRun) => run.repeats.map((repeat) => repeat.notes[0].i);

test('once through, the run is the exercise as it was: the same notes, the same squares on the neck, one time through', () => {
  const faults: string[] = [];
  for (const each of EVERY_PATTERN) {
    const exercise = walk(each.upTheNeck ? 4 : 5, each);
    const { run, neck } = repeatRun(exercise, 1);
    if (frets(run.notes) !== frets(placesOf(exercise))) faults.push(`${JSON.stringify(each)}: notes`);
    if (JSON.stringify(neck) !== JSON.stringify(neckNotes(exercise))) faults.push(`${JSON.stringify(each)}: neck`);
    if (run.repeats.length !== 1 || run.repeats[0].lead || run.repeats[0].notes.length !== run.notes.length) faults.push(`${JSON.stringify(each)}: repeats`);
  }
  for (const key of [G_MAJOR, B_FLAT])
    for (const box of BOX_NUMBERS)
      for (const way of SCALE_PATTERNS) {
        const exercise = scale(box, way, key);
        const { run, neck } = repeatRun(exercise, 1);
        if (frets(run.notes) !== frets(placesOf(exercise)) || JSON.stringify(neck) !== JSON.stringify(neckNotes(exercise))) faults.push(`box ${box} ${way} in ${key.name}`);
      }
  expect(faults).toEqual([]);
  expect(repeatRun(scale(1, 'threes'), 1).run, 'a scale on the stage, as scaleHalves builds it').toEqual(scaleHalves(1, 'threes'));
  expect(repeatRun(walk(5, simplePattern('1234')), 1).run, 'the walk, as spiderRun does').toEqual(spiderRun(5, simplePattern('1234')));
});

test('the plain walk goes round again as it turns at the high e: the low E, played the same both ways, once; the next time starts on the A string', () => {
  const { run } = repeatRun(walk(5, pattern('1234', ONE_STRING)), 2);
  expect(run.notes).toHaveLength(84);
  expect(notesOf(run, 40, 52), 'the end of the first time back, then down from the A string').toBe('E5 E6 E7 E8 A5 A6 A7 A8 D5 D6 D7 D8');
  expect(notesOf(run, 20, 28), 'as at the high e, played once').toBe('e5 e6 e7 e8 B5 B6 B7 B8');
  expect(starts(run)).toEqual([0, 44]);
  expect(run.repeats.map((repeat) => repeat.lead), 'the second leaves out the low E’s four').toEqual([0, 4]);
  expect(run.repeats[1].passes.map((pass) => `${pass.way} ${pass.groups.length}`)).toEqual(['down 5', 'back 5']);
  expect(twice(run), 'no note twice running').toEqual([]);
});

test('reversed, the walk goes round again as it turns at the high e: the group at the low E both ways, the note at the turn played again, as the high e’s', () => {
  const { run } = repeatRun(walk(5, pattern('1234', ONE_STRING, { reverse: true })), 2);
  expect(run.notes).toHaveLength(96);
  expect(notesOf(run, 20, 28), 'at the high e').toBe('e5 e6 e7 e8 e8 e7 e6 e5');
  expect(notesOf(run, 44, 52), 'at the low E, the same').toBe('E8 E7 E6 E5 E5 E6 E7 E8');
  expect(run.repeats.map((repeat) => repeat.lead)).toEqual([0, 0]);
  expect(twice(run), 'the turns, and only the turns').toEqual([24, 48, 72]);
});

test('mirrored across strings, the group at the low E is played both ways and no note is struck twice running', () => {
  const { run } = repeatRun(walk(5, pattern('1234', [0, 1, 0, 1], { mirror: true })), 3);
  const once = repeatRun(walk(5, pattern('1234', [0, 1, 0, 1], { mirror: true })), 1).run.notes.length;
  expect(run.notes).toHaveLength(3 * once);
  expect(notesOf(run, once - 4, once + 4), 'back as mirrored, then down as the way down plays it').toBe('E8 A7 E6 A5 E5 A6 E7 A8');
  expect(twice(run)).toEqual([]);
});

test('up the neck, each time through starts again from the fret picked, down from the low E: the hand moves back, so nothing is left out', () => {
  const five = repeatRun(walk(5, pattern('1234', ONE_STRING, { reverse: true, upTheNeck: true })), 2).run;
  expect(five.notes).toHaveLength(240);
  expect(five.passes.map((pass) => `${pass.repeat} ${pass.way} ${pass.from}`)).toEqual([
    '0 down 5',
    '0 back 6',
    '0 down 7',
    '0 back 8',
    '0 down 9',
    '1 down 5',
    '1 back 6',
    '1 down 7',
    '1 back 8',
    '1 down 9',
  ]);
  expect(notesOf(five, 116, 124), 'from the pinky on 12 on the high e, back to fret 5 on the low E').toBe('e9 e10 e11 e12 E5 E6 E7 E8');
  // From fret 4 the last time across is back, ending on the low E with the hand on 9.
  const four = repeatRun(walk(4, pattern('1234', ONE_STRING, { upTheNeck: true })), 2).run;
  expect(notesOf(four, four.repeats[1].notes[0].i - 4, four.repeats[1].notes[0].i + 4)).toBe('E9 E10 E11 E12 E4 E5 E6 E7');
  expect(four.repeats.map((repeat) => repeat.lead)).toEqual([0, 0]);
});

test('a scale goes round again as it turns at the top: straight, its lowest note, which ends one time and would start the next, is played once; in a pattern of groups, both times, each time through whole', () => {
  const { run } = repeatRun(scale(1, 'straight'), 2);
  expect(run.notes).toHaveLength(33 + 32);
  expect(notesOf(run, 30, 36), 'down to the F sharp on the low E, then up from the G').toBe('E5 E3 E2 E3 E5 A2');
  expect(run.repeats.map((repeat) => repeat.lead)).toEqual([0, 1]);
  expect(run.repeats[1].passes[0].groups[0].notes.map(named), 'its first string a note shorter').toEqual(['E3', 'E5']);
  // In threes the last group down, E5 E3 E2, is followed by the first up whole.
  const threes = repeatRun(scale(1, 'threes'), 2).run;
  expect(threes.notes).toHaveLength(90 + 90);
  expect(notesOf(threes, 87, 93), 'down to the F sharp on the low E, then up from it again').toBe('E5 E3 E2 E2 E3 E5');
  expect(notesOf(threes, 42, 48), 'the turn at the top, the A on the high e both ways').toBe('e2 e3 e5 e5 e3 e2');
  expect(threes.repeats.map((repeat) => repeat.lead)).toEqual([0, 0]);
  // Every box, in every pattern, two keys, up to eight times through. Straight, no note is played twice running, and each time after the first is the
  // first without its first note. In a pattern of groups a note is played twice at each join and each turn and nowhere else, and each time is the first whole.
  const faults: string[] = [];
  for (const key of [G_MAJOR, B_FLAT])
    for (const box of BOX_NUMBERS)
      for (const way of SCALE_PATTERNS) {
        const once = repeatRun(scale(box, way, key), 1).run;
        const { run: eight } = repeatRun(scale(box, way, key), MAX_REPEATS);
        const name = `box ${box} ${way} in ${key.name}`;
        const lead = way === 'straight' ? 1 : 0;
        const again = lead ? [] : eight.repeats.flatMap((repeat) => [...(repeat.i ? [repeat.notes[0].i] : []), repeat.passes[1].groups[0].notes[0].i]);
        if (String(twice(eight)) !== String(again)) faults.push(`${name}: twice running at ${twice(eight)}, not ${again}`);
        for (const repeat of eight.repeats.slice(1))
          if (frets(repeat.notes) !== frets(once.notes.slice(lead)) || repeat.lead !== lead) faults.push(`${name}: time ${repeat.i + 1}`);
      }
  expect(faults).toEqual([]);
});

test('the notes a run comes to, once, twice and eight times through', () => {
  const counts = (exercise: DrillExercise) => [1, 2, 8].map((times) => repeatRun(exercise, times).run.notes.length);
  expect(counts(walk(5, pattern('1234', ONE_STRING))), 'the plain walk').toEqual([44, 84, 324]);
  expect(counts(walk(5, pattern('1234', ONE_STRING, { reverse: true }))), 'reversed').toEqual([48, 96, 384]);
  expect(counts(walk(5, pattern('1234', [0, 1, 2, 3]))), 'the diagonal').toEqual([52, 100, 388]);
  expect(counts(walk(5, pattern('1234', [0, 1, 2, 3], { reverse: true }))), 'the diagonal reversed').toEqual([72, 144, 576]);
  expect(counts(walk(1, pattern('1234', ONE_STRING, { upTheNeck: true }))), 'up the neck from fret 1').toEqual([216, 432, 1728]);
  expect(counts(walk(5, pattern('1234', ONE_STRING, { upTheNeck: true }))), 'up the neck from fret 5').toEqual([120, 240, 960]);
  expect(counts(scale(1, 'straight')), 'box 1 up and back').toEqual([33, 65, 257]);
  expect(counts(scale(1, 'thirds')), 'box 1 in thirds: 15 pairs up and 15 down, the top note played both ways').toEqual([60, 120, 480]);
  expect(counts(scale(1, 'threes')), 'box 1 in threes: 15 groups of three up and 15 down').toEqual([90, 180, 720]);
  expect(counts(scale(1, 'fours')), 'box 1 in fours: 14 groups of four up and 14 down').toEqual([112, 224, 896]);
});

test('a scale in groups, with a group to a click, starts every group on a click: up, down and each time through', () => {
  // Threes in triplets, fours in sixteenths, thirds in eighths: a group's first note is a whole number of groups into the run.
  const faults: string[] = [];
  for (const key of [G_MAJOR, B_FLAT])
    for (const box of BOX_NUMBERS)
      for (const [way, size] of [['threes', 3], ['fours', 4], ['thirds', 2]] as const) {
        const { run } = repeatRun(scale(box, way, key), MAX_REPEATS);
        const off = run.groups.filter((group) => group.notes[0].i % size || group.notes.length !== size);
        if (off.length) faults.push(`box ${box} ${way} in ${key.name}: ${off.length} of ${run.groups.length} groups off the click`);
      }
  expect(faults).toEqual([]);
});

test('every walk, any times through: the times hold their passes, the passes their groups and the groups their notes, each once and in order; each time after the first plays the first’s notes from its lead on', () => {
  const faults: string[] = [];
  for (const each of EVERY_PATTERN.filter((_, k) => k % 7 === 0)) {
    const exercise = walk(each.upTheNeck ? 3 : 5, each);
    const once = repeatRun(exercise, 1).run;
    const { run, neck } = repeatRun(exercise, 3);
    const code = JSON.stringify(each);
    const passes = run.repeats.flatMap((repeat) => repeat.passes);
    const groups = passes.flatMap((pass) => pass.groups);
    const notes = run.repeats.flatMap((repeat) => repeat.notes);
    if (passes.some((pass, p) => pass !== run.passes[p] || pass.i !== p || run.repeats[pass.repeat].passes[0].repeat !== pass.repeat)) faults.push(`${code}: passes`);
    if (groups.some((group, g) => group !== run.groups[g] || group.i !== g)) faults.push(`${code}: groups`);
    if (notes.length !== run.notes.length || notes.some((note, i) => note !== run.notes[i] || note.i !== i || run.passes[note.pass].groups[0].notes[0].i > i)) faults.push(`${code}: notes`);
    if (groups.flatMap((group) => group.notes).some((note, i) => note !== run.notes[i])) faults.push(`${code}: notes in groups`);
    if (neck.length !== run.notes.length || neck.some((square, i) => square.group !== run.notes[i].group)) faults.push(`${code}: neck`);
    for (const repeat of run.repeats) if (frets(repeat.notes) !== frets(once.notes.slice(repeat.lead))) faults.push(`${code}: time ${repeat.i + 1}`);
  }
  expect(faults).toEqual([]);
});

test('the neck holds the time through at the line, and the group after it across the join; once through, the whole run', () => {
  const { run } = repeatRun(walk(5, pattern('1234', ONE_STRING)), 3);
  expect(neckSpan(run, 0), 'before a run: the first time, and the second’s A string').toEqual({ from: 0, to: 48 });
  expect(neckSpan(run, 43), 'on its last note, the same').toEqual({ from: 0, to: 48 });
  expect(neckSpan(run, 44), 'on the second time’s first').toEqual({ from: 44, to: 88 });
  expect(neckSpan(run, run.notes.length - 1), 'on the last: no join after it').toEqual({ from: 84, to: 124 });
  const once = repeatRun(walk(5, pattern('1234', ONE_STRING)), 1).run;
  expect(neckSpan(once, 20)).toEqual({ from: 0, to: 44 });
});

test('the picks keep each exercise’s times through, read back; once through, or anything not from 2 to 8, is kept as nothing, as picks were kept before', () => {
  expect(readRepeats(4)).toEqual({ repeats: 4 });
  for (const raw of [undefined, null, 1, 0, -2, 9, 2.5, '4', true]) expect(readRepeats(raw), String(raw)).toEqual({});
  expect(timesThrough({})).toBe(1);
  expect(timesThrough({ repeats: 6 })).toBe(6);

  const picks = sanitizePicks({ spider: { pattern: '1324', fret: 7, repeats: 4 }, scale: { box: 2, repeats: 8 } });
  expect([picks.spider.repeats, picks.scale.repeats], 'each its own').toEqual([4, 8]);
  expect(sanitizePicks(JSON.parse(JSON.stringify(keptPicks(picks)))), 'kept and read back').toEqual(picks);
  const before = sanitizePicks({ spider: { pattern: '1324', fret: 7 } });
  expect('repeats' in before.spider || 'repeats' in before.scale, 'none kept: once through, nothing added').toBe(false);
  expect(JSON.stringify(keptPicks(before)), 'kept as before').not.toContain('repeats');
  expect(sanitizePicks({ spider: { repeats: 12 }, scale: { repeats: 1 } }).spider, 'out of range').not.toHaveProperty('repeats');
  // A ladder is the exercise's, whatever its times through.
  const exercise: DrillExercise = { kind: 'spider', pattern: picks.spider.pattern, fret: picks.spider.fret, notes: picks.spider.notes };
  expect(ladderKey(exercise)).toBe('spider:1324@7/quarters');
});
