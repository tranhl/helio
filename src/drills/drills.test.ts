import { expect, test } from 'vitest';
import { DEFAULT_PICKS, DRILL_KEYS, keptPicks, ladderRows, maxFret, playable, sanitizePicks, stopAt, tabLines } from './drills.ts';
import { SPIDER_FRET } from '../today/plan.ts';
import { readPattern, SCALE_PATTERNS, scaleHalves, simplePattern, spiderRun } from '../today/exercises.ts';
import { BOX_NUMBERS, G_MAJOR, KEYS } from '../learn/scale/scale.ts';
import type { DrillExercise, DrillPicks } from './drills.types.ts';
import type { BoxNumber, Key } from '../learn/scale/scale.types.ts';
import type { NoteValue, ScalePattern, SpiderPattern, StageRun } from '../today/today.types.ts';

const SIMPLE = { advanced: false, orders: [] };
/** A key, by its name. */
const keyNamed = (name: string): Key => KEYS.find((key) => key.name === name)!;
/** The spider walk's picks as they start, with these changed. */
const spiderPicks = (changes: Partial<DrillPicks['spider']>): DrillPicks => ({ ...DEFAULT_PICKS, spider: { ...DEFAULT_PICKS.spider, ...changes } });

test('the picks kept are read back, and any that are not a choice are the default', () => {
  expect(sanitizePicks(null), 'the spider walk on the stage, in quarters, from fret 5, on the ladder; the scale box 1 straight up and down, in G major, in eighths').toEqual({
    playing: 'spider',
    spider: { pattern: { order: '1234', strings: [0, 0, 0, 0], reverse: false, mirror: false, upTheNeck: false }, fret: 5, notes: 'quarters', bpm: 60 },
    scale: { box: 1, pattern: 'straight', key: { name: 'G', pc: 7 }, notes: 'eighths', bpm: 60 },
    ladder: true,
    fingers: true,
    advanced: false,
    orders: [],
  });
  expect(sanitizePicks('junk')).toEqual(DEFAULT_PICKS);
  expect(sanitizePicks({ spider: { pattern: '1423', fret: 9 } }).spider.fret, 'any fret from 1 to 9').toBe(9);
  expect(
    sanitizePicks({
      playing: 'lute',
      spider: { pattern: '1123', fret: 10, notes: 'halves', bpm: 200 },
      scale: { box: 6, pattern: 'fives', key: 'H', notes: 'halves', bpm: 30 },
      ladder: 'no',
      advanced: 1,
      orders: 'none',
    }),
  ).toEqual(DEFAULT_PICKS);
  expect(sanitizePicks({ scale: { box: '2', key: 'Bb', bpm: 90.5 } }).scale, 'a box as a word, a key spelled otherwise, a tempo not whole').toEqual(DEFAULT_PICKS.scale);
  expect(sanitizePicks({ spider: { pattern: '1324', fret: '7', bpm: 90.5 } })).toEqual(spiderPicks({ pattern: simplePattern('1324') }));
  expect(sanitizePicks({ spider: { fret: 0 } }).spider.fret).toBe(5);
  expect(sanitizePicks({ spider: { fret: 4.5 } }).spider.fret).toBe(5);
});

test('triplets are kept for a scale in threes alone: with any other pattern, or the spider walk, they are read back as the default', () => {
  const scale = (pattern: ScalePattern) => sanitizePicks({ scale: { box: 2, pattern, key: 'G', notes: 'triplets', bpm: 72 } }).scale.notes;
  expect(scale('threes')).toBe('triplets');
  expect(SCALE_PATTERNS.filter((pattern) => pattern !== 'threes').map(scale)).toEqual(['eighths', 'eighths', 'eighths']);
  expect(sanitizePicks({ spider: { pattern: '1234', fret: 5, notes: 'triplets' } }).spider.notes).toBe('quarters');
});

test('each exercise keeps its own picks, the one on the stage too, and they are read back as they were; the scale’s key is kept by its name', () => {
  const picks: DrillPicks = {
    playing: 'scale',
    spider: { pattern: { order: '2413', strings: [0, 2, 0, 2], reverse: false, mirror: true, upTheNeck: false }, fret: 7, notes: 'sixteenths', bpm: 92 },
    scale: { box: 4, pattern: 'thirds', key: keyNamed('B♭'), notes: 'quarters', bpm: 120 },
    ladder: false,
    fingers: false,
    advanced: true,
    orders: ['2413', '3142'],
  };
  const kept = JSON.parse(JSON.stringify(keptPicks(picks)));
  expect(kept.spider.pattern, 'the pattern as a word').toBe('2413.0202m');
  expect(kept.scale.key, 'the key by its name').toBe('B♭');
  expect(sanitizePicks(kept)).toEqual(picks);
  expect(sanitizePicks({ ...kept, orders: ['2413', '1234', '2413', '1123', 7] }).orders, 'a common order, one kept twice, or one that is not an order, is dropped').toEqual(['2413']);
  for (const key of KEYS) expect(sanitizePicks(JSON.parse(JSON.stringify(keptPicks({ ...picks, scale: { ...picks.scale, key } })))).scale.key, key.name).toEqual(key);
});

test('the picks kept before Drills played scales are the spider walk’s, nothing lost, the scale as it starts', () => {
  expect(sanitizePicks({ pattern: '2413.0101r', fret: 2, notes: 'sixteenths', ladder: false, bpm: 92, advanced: true, orders: ['2413'] })).toEqual({
    playing: 'spider',
    spider: { pattern: { order: '2413', strings: [0, 1, 0, 1], reverse: true, mirror: false, upTheNeck: false }, fret: 2, notes: 'sixteenths', bpm: 92 },
    scale: DEFAULT_PICKS.scale,
    ladder: false,
    fingers: true, // picks kept before the fingers' names could be hidden show them
    advanced: true,
    orders: ['2413'],
  });
  expect(sanitizePicks({ pattern: '1324', fret: 7 }), 'picks kept before the ladder could be turned off, or the note value picked').toEqual(spiderPicks({ pattern: simplePattern('1324'), fret: 7 }));
  expect(sanitizePicks({ pattern: '1123', fret: 10, notes: 'halves', ladder: 'no', fingers: 0, bpm: 200, advanced: 1, orders: 'none' })).toEqual(DEFAULT_PICKS);
});

test('the picks kept before the walk had patterns read back as that order on one string, the same both ways, nothing else lost', () => {
  expect(sanitizePicks({ pattern: '1423', fret: 2, notes: 'eighths', ladder: false, bpm: 92 })).toEqual({
    playing: 'spider',
    spider: { pattern: { order: '1423', strings: [0, 0, 0, 0], reverse: false, mirror: false, upTheNeck: false }, fret: 2, notes: 'eighths', bpm: 92 },
    scale: DEFAULT_PICKS.scale,
    ladder: false,
    fingers: true,
    ...SIMPLE,
  });
});

test('a pattern kept mirrored where mirroring plays what reversing does is read back reversed', () => {
  const read = (pattern: string) => sanitizePicks({ spider: { pattern } }).spider.pattern;
  expect(read('1324m')).toEqual({ ...simplePattern('1324'), reverse: true });
  expect(read('1324rm')).toEqual(simplePattern('1324'));
  expect(read('1243.0101m'), 'two strings, the same both ways in the order played').toEqual({ order: '1243', strings: [0, 1, 0, 1], reverse: true, mirror: false, upTheNeck: false });
  expect(read('1234.0101m'), 'two strings that differ both ways: mirrored stays').toEqual({ order: '1234', strings: [0, 1, 0, 1], reverse: false, mirror: true, upTheNeck: false });
  expect(read('1324mu'), 'up the neck too').toEqual({ ...simplePattern('1324'), reverse: true, upTheNeck: true });
});

test('a walk up the neck is kept as its own word and read back; from fret 9, where the hand would never move, it starts on 8', () => {
  const upTheNeck: SpiderPattern = { ...simplePattern('1324'), reverse: true, upTheNeck: true };
  const picks = spiderPicks({ pattern: upTheNeck, fret: 2, notes: 'sixteenths', bpm: 92 });
  const kept = JSON.parse(JSON.stringify(keptPicks(picks)));
  expect(kept.spider.pattern).toBe('1324ru');
  expect(sanitizePicks(kept)).toEqual(picks);
  expect(sanitizePicks({ spider: { pattern: '1324u', fret: 9 } }).spider.fret, 'fret 9, kept before').toBe(8);
  expect(sanitizePicks({ spider: { pattern: '1324', fret: 9 } }).spider.fret, 'in place, fret 9 as it was').toBe(9);
  // c and a string at the end of the word, kept by a version of the walk never committed: the walk as it starts, the rest as kept.
  expect(sanitizePicks({ spider: { pattern: '1324c3', fret: 9, notes: 'sixteenths', bpm: 92 } }).spider).toEqual({ pattern: simplePattern('1234'), fret: 9, notes: 'sixteenths', bpm: 92 });
});

test('the walk picked is played as Drills can: the plainest pattern that plays its notes, up the neck from fret 8 at most', () => {
  const diagonal: SpiderPattern = { order: '1234', strings: [0, 1, 2, 3], reverse: true, mirror: true, upTheNeck: false };
  expect(playable({ ...DEFAULT_PICKS.spider, pattern: diagonal, fret: 9 }), 'in place, as picked').toEqual({ ...DEFAULT_PICKS.spider, pattern: diagonal, fret: 9 });
  expect(playable({ ...DEFAULT_PICKS.spider, pattern: { ...diagonal, upTheNeck: true }, fret: 9 }), 'up the neck, from 8').toEqual({
    ...DEFAULT_PICKS.spider,
    pattern: { ...diagonal, upTheNeck: true },
    fret: 8,
  });
  expect(playable({ ...DEFAULT_PICKS.spider, pattern: { ...simplePattern('1324'), mirror: true, upTheNeck: true } }).pattern, 'mirrored on one string: reversed').toEqual({
    ...simplePattern('1324'),
    reverse: true,
    upTheNeck: true,
  });
  expect(maxFret(simplePattern('1234'))).toBe(9);
  expect(maxFret({ ...simplePattern('1234'), upTheNeck: true })).toBe(8);
});

const spider = (pattern: SpiderPattern, fret: number, notes: NoteValue): DrillExercise => ({ kind: 'spider', pattern, fret, notes });

test('a walk up the neck climbs a ladder of its own, listed after the walk in place in its order and shape, never Today’s; from fret 9, which it never starts on, it is not listed', () => {
  const rungs = {
    'spider:1324u': { bpm: 64, clean: 0, messy: 0 },
    'spider:1324ru@1': { bpm: 64, clean: 0, messy: 0 },
    'spider:1324u@9': { bpm: 64, clean: 0, messy: 0 },
    'spider:1324': { bpm: 88, clean: 0, messy: 0 },
    'spider:1324r': { bpm: 64, clean: 0, messy: 0 },
    'spider:1324c0': { bpm: 72, clean: 0, messy: 0 }, // kept by a version of the walk never committed: not a key the ladder writes
  };
  const upTheNeck = (reverse = false) => ({ ...simplePattern('1324'), reverse, upTheNeck: true });
  expect(ladderRows(rungs, spider(upTheNeck(), SPIDER_FRET, 'eighths'), [])).toEqual([
    { exercise: spider(simplePattern('1324'), 5, 'eighths'), rung: { bpm: 88, clean: 0, messy: 0 }, current: false, today: true },
    { exercise: spider({ ...simplePattern('1324'), reverse: true }, 5, 'eighths'), rung: { bpm: 64, clean: 0, messy: 0 }, current: false, today: false },
    { exercise: spider(upTheNeck(), 5, 'eighths'), rung: { bpm: 64, clean: 0, messy: 0 }, current: true, today: false },
    { exercise: spider(upTheNeck(true), 1, 'eighths'), rung: { bpm: 64, clean: 0, messy: 0 }, current: false, today: false },
  ]);
});
const scale = (box: BoxNumber, pattern: ScalePattern, key: Key, notes: NoteValue): DrillExercise => ({ kind: 'scale', box, pattern, key, notes });

test('the spider walks listed are those climbed and the one picked, read back from the keys: by order, then shape, then the way back, then fret, then note value', () => {
  const rungs = {
    'spider:1423@1': { bpm: 120, clean: 1, messy: 0 },
    'spider:1324': { bpm: 88, clean: 0, messy: 0 },
    'spider:1234/quarters': { bpm: 60, clean: 1, messy: 0 },
    'spider:1234@9': { bpm: 60, clean: 0, messy: 0 }, // set back to where it started
    'spider:1423@3': { bpm: 60, clean: 0, messy: 1 }, // where it started, a messy run in
    'spider:1324@8/sixteenths': { bpm: 64, clean: 0, messy: 0 },
    'spider:1234.0101r@7': { bpm: 72, clean: 0, messy: 0 },
    'spider:1234.0101': { bpm: 64, clean: 1, messy: 0 },
    'spider:1234@12': { bpm: 80, clean: 0, messy: 0 }, // not a fret Drills starts from
    'spider:1234@5': { bpm: 80, clean: 0, messy: 0 }, // not a key the ladder writes
  };
  const twoStrings: SpiderPattern = { order: '1234', strings: [0, 1, 0, 1], reverse: false, mirror: false, upTheNeck: false };
  const picked = spider(simplePattern('1234'), 7, 'sixteenths');
  expect(ladderRows(rungs, picked, [])).toEqual([
    { exercise: spider(simplePattern('1234'), 5, 'quarters'), rung: { bpm: 60, clean: 1, messy: 0 }, current: false, today: false },
    { exercise: picked, rung: { bpm: 60, clean: 0, messy: 0 }, current: true, today: false },
    { exercise: spider(twoStrings, 5, 'eighths'), rung: { bpm: 64, clean: 1, messy: 0 }, current: false, today: false },
    { exercise: spider({ ...twoStrings, reverse: true }, 7, 'eighths'), rung: { bpm: 72, clean: 0, messy: 0 }, current: false, today: false },
    { exercise: spider(simplePattern('1324'), 5, 'eighths'), rung: { bpm: 88, clean: 0, messy: 0 }, current: false, today: true },
    { exercise: spider(simplePattern('1324'), 8, 'sixteenths'), rung: { bpm: 64, clean: 0, messy: 0 }, current: false, today: false },
    { exercise: spider(simplePattern('1423'), 1, 'eighths'), rung: { bpm: 120, clean: 1, messy: 0 }, current: false, today: false },
    { exercise: spider(simplePattern('1423'), 3, 'eighths'), rung: { bpm: 60, clean: 0, messy: 1 }, current: false, today: false },
  ]);

  const today = spider(simplePattern('1324'), 5, 'eighths');
  expect(ladderRows(rungs, today, []).filter((row) => row.current), 'the one picked, climbed, is listed once').toEqual([
    { exercise: today, rung: { bpm: 88, clean: 0, messy: 0 }, current: true, today: true },
  ]);
  expect(ladderRows(rungs, today, [])).toHaveLength(7);

  expect(ladderRows({}, today, []), 'nothing climbed: the one picked alone').toEqual([{ exercise: today, rung: { bpm: 60, clean: 0, messy: 0 }, current: true, today: true }]);

  // On one string, mirroring plays what reversing does: listed as its ladder is kept, reversed. Both together are Today's.
  const mirrored = spider({ ...simplePattern('1324'), mirror: true }, 5, 'eighths');
  expect(ladderRows({}, mirrored, [])).toEqual([
    { exercise: spider({ ...simplePattern('1324'), reverse: true }, 5, 'eighths'), rung: { bpm: 60, clean: 0, messy: 0 }, current: true, today: false },
  ]);
  const both = spider({ ...simplePattern('1324'), reverse: true, mirror: true }, 5, 'eighths');
  expect(ladderRows(rungs, both, []).filter((row) => row.current)).toEqual([{ exercise: today, rung: { bpm: 88, clean: 0, messy: 0 }, current: true, today: true }]);
});

test('the scales listed come first: by box, then pattern, then key, G first, then note value; Today’s is a box learned, in G major, in eighths', () => {
  const rungs = {
    'spider:1324': { bpm: 88, clean: 0, messy: 0 },
    'scale:2:thirds@B♭': { bpm: 64, clean: 0, messy: 0 },
    'scale:2:thirds': { bpm: 72, clean: 1, messy: 0 },
    'scale:2:straight/sixteenths': { bpm: 64, clean: 0, messy: 0 },
    'scale:1:fours@C': { bpm: 60, clean: 1, messy: 0 },
    'scale:2:thirds@C': { bpm: 68, clean: 0, messy: 0 },
    'scale:2:thirds@C/quarters': { bpm: 64, clean: 0, messy: 0 },
    'scale:3:threes': { bpm: 60, clean: 0, messy: 0 }, // not climbed
    'scale:6:threes': { bpm: 80, clean: 0, messy: 0 }, // not a key the ladder writes
  };
  const [C, B_FLAT] = [keyNamed('C'), keyNamed('B♭')];
  const rung = (bpm: number, clean = 0) => ({ bpm, clean, messy: 0 });
  const box1 = scale(1, 'straight', G_MAJOR, 'eighths');
  expect(ladderRows(rungs, box1, [2])).toEqual([
    { exercise: box1, rung: rung(60), current: true, today: false }, // box 1 not learned
    { exercise: scale(1, 'fours', C, 'eighths'), rung: rung(60, 1), current: false, today: false },
    { exercise: scale(2, 'straight', G_MAJOR, 'sixteenths'), rung: rung(64), current: false, today: false },
    { exercise: scale(2, 'thirds', G_MAJOR, 'eighths'), rung: rung(72, 1), current: false, today: true },
    { exercise: scale(2, 'thirds', C, 'quarters'), rung: rung(64), current: false, today: false },
    { exercise: scale(2, 'thirds', C, 'eighths'), rung: rung(68), current: false, today: false },
    { exercise: scale(2, 'thirds', B_FLAT, 'eighths'), rung: rung(64), current: false, today: false },
    { exercise: spider(simplePattern('1324'), 5, 'eighths'), rung: rung(88), current: false, today: true },
  ]);
  expect(ladderRows(rungs, box1, [1, 2]).map((row) => row.today), 'box 1 learned: Today plays it too').toEqual([true, false, false, true, false, false, false, true]);

  // A spider walk picked is listed among the walks, after the scales; a scale picked, climbed, once.
  const walk = spider(simplePattern('1234'), 5, 'quarters');
  expect(ladderRows(rungs, walk, [2]).map((row) => row.current)).toEqual([false, false, false, false, false, false, true, false]);
  const picked = scale(2, 'thirds', B_FLAT, 'eighths');
  expect(ladderRows(rungs, picked, [2]).filter((row) => row.current)).toEqual([{ exercise: picked, rung: rung(64), current: true, today: false }]);
  expect(ladderRows(rungs, picked, [2])).toHaveLength(7);
});

test('in threes, the ladder Today climbs is the one in triplets; the one in eighths is Drills’ alone', () => {
  const rungs = { 'scale:2:threes': { bpm: 72, clean: 0, messy: 0 }, 'scale:2:threes/triplets': { bpm: 64, clean: 0, messy: 0 } };
  const rows = ladderRows(rungs, scale(2, 'threes', G_MAJOR, 'triplets'), [2]);
  expect(rows.map((row) => [row.exercise.notes, row.rung.bpm, row.today])).toEqual([
    ['eighths', 72, false],
    ['triplets', 64, true],
  ]);
  expect(ladderRows(rungs, scale(2, 'threes', G_MAJOR, 'triplets'), [1]).map((row) => row.today), 'box 2 not learned').toEqual([false, false]);
});

test('the keys offered for a scale are the twelve, each once, G major first, then the rest from C', () => {
  expect(DRILL_KEYS.map((key) => key.name)).toEqual(['G', ...KEYS.map((key) => key.name).filter((name) => name !== 'G')]);
  expect(DRILL_KEYS[1].name).toBe('C');
  expect(new Set(DRILL_KEYS.map((key) => key.pc)).size).toBe(12);
});

test('once a run is over, the tab stops on the first note that went wrong, a wrong note or one not heard, past any early or late; with none, on the first early or late; with neither, on the first note', () => {
  expect(stopAt(['tight', 'late', 'close', 'missed', 'wrong'])).toBe(3);
  expect(stopAt(['early', 'tight', 'wrong', 'missed'])).toBe(2);
  expect(stopAt(['tight', 'close', 'late', 'early'])).toBe(2);
  expect(stopAt(['tight', 'close', 'tight'])).toBe(0);
  expect(stopAt([])).toBe(0);
});

/** A run's lines as This run writes them: each its pass, whether it goes on from the line before, and its groups. */
const lines = (run: StageRun, phone: boolean) => tabLines(run, phone).map(({ pass, on, groups }) => `${pass.i}${on ? ' on' : ''}: ${groups.map((group) => group.i).join(' ')}`);
/** Each line's notes. */
const lengths = (run: StageRun, phone: boolean) => tabLines(run, phone).map(({ groups }) => groups.reduce((sum, group) => sum + group.notes.length, 0));

test("This run writes the walk a line a time across, and on a phone two, the second the rest of the time across, on", () => {
  const up = spiderRun(5, readPattern('1234ru')!);
  expect(lines(up, false)).toEqual(['0: 0 1 2 3 4 5', '1: 6 7 8 9 10 11', '2: 12 13 14 15 16 17', '3: 18 19 20 21 22 23', '4: 24 25 26 27 28 29']);
  expect(lines(up, true).slice(0, 4)).toEqual(['0: 0 1 2', '0 on: 3 4 5', '1: 6 7 8', '1 on: 9 10 11']);
  expect(lines(up, true)).toHaveLength(10);
  // In place, the way back leaves out the high e it bounced off: five groups, three then two.
  expect(lines(spiderRun(5), true)).toEqual(['0: 0 1 2', '0 on: 3 4 5', '1: 6 7 8', '1 on: 9 10']);
  // On the diagonal, three groups a time across: two, then one.
  expect(lines(spiderRun(5, readPattern('1234.0123')!), true).slice(0, 2)).toEqual(['0: 0 1', '0 on: 2']);
  // Every note once, in the order played, on a phone or not, for every shape.
  for (const code of ['1234', '1234r', '1234.0101', '1234.0123rmu', '1234.0202u', '2413u']) {
    const run = spiderRun(3, readPattern(code)!);
    for (const phone of [false, true]) expect(tabLines(run, phone).flatMap(({ groups }) => groups.flatMap((group) => group.notes.map((note) => note.i)))).toEqual(run.notes.map((note) => note.i));
  }
});

test('This run writes a scale a line a half, up then down; a half with more notes than the walk has on a line goes on over as many lines as it takes, its groups shared out evenly', () => {
  // Box 1 straight: 17 notes up and 16 down, a line each; on a phone, two.
  expect(lines(scaleHalves(1, 'straight'), false)).toEqual(['0: 0 1 2 3 4 5', '1: 6 7 8 9 10 11']);
  expect(lines(scaleHalves(1, 'straight'), true)).toEqual(['0: 0 1 2', '0 on: 3 4 5', '1: 6 7 8', '1 on: 9 10 11']);
  // In threes, 45 notes up and 45 down: two lines each, of 24 and 21; on a phone, four, of 12 at most.
  expect(lengths(scaleHalves(1, 'threes'), false)).toEqual([24, 21, 24, 21]);
  expect(lengths(scaleHalves(1, 'threes'), true)).toEqual([12, 12, 12, 9, 12, 12, 12, 9]);
  expect(lines(scaleHalves(1, 'threes'), false).map((line) => line.split(':')[0])).toEqual(['0', '0 on', '1', '1 on']);
  // Every note once, in the order played, and never more on a line than the walk's most: 24, or 12 on a phone.
  for (const box of BOX_NUMBERS)
    for (const pattern of SCALE_PATTERNS) {
      const run = scaleHalves(box, pattern);
      for (const phone of [false, true]) {
        expect(tabLines(run, phone).flatMap(({ groups }) => groups.flatMap((group) => group.notes.map((note) => note.i))), `box ${box} ${pattern}`).toEqual(run.notes.map((note) => note.i));
        expect(Math.max(...lengths(run, phone)), `box ${box} ${pattern}${phone ? ' on a phone' : ''}: the most on a line`).toBeLessThanOrEqual(phone ? 12 : 24);
      }
    }
});
