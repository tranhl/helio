import { expect, test } from 'vitest';
import { DEFAULT_PICKS, DRILL_KEYS, keptPicks, ladderRows, sanitizePicks } from './drills.ts';
import { simplePattern } from '../today/exercises.ts';
import { G_MAJOR, KEYS } from '../learn/scale/scale.ts';
import type { DrillExercise, DrillPicks } from './drills.types.ts';
import type { BoxNumber, Key } from '../learn/scale/scale.types.ts';
import type { NoteValue, ScalePattern, SpiderPattern } from '../today/today.types.ts';

const SIMPLE = { advanced: false, orders: [] };
/** A key, by its name. */
const keyNamed = (name: string): Key => KEYS.find((key) => key.name === name)!;
/** The spider walk's picks as they start, with these changed. */
const spiderPicks = (changes: Partial<DrillPicks['spider']>): DrillPicks => ({ ...DEFAULT_PICKS, spider: { ...DEFAULT_PICKS.spider, ...changes } });

test('the picks kept are read back, and any that are not a choice are the default', () => {
  expect(sanitizePicks(null), 'the spider walk on the stage, in quarters, from fret 5, on the ladder; the scale box 1 straight up and down, in G major, in eighths').toEqual({
    playing: 'spider',
    spider: { pattern: { order: '1234', strings: [0, 0, 0, 0], reverse: false, mirror: false }, fret: 5, notes: 'quarters', bpm: 60 },
    scale: { box: 1, pattern: 'straight', key: { name: 'G', pc: 7 }, notes: 'eighths', bpm: 60 },
    ladder: true,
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

test('each exercise keeps its own picks, the one on the stage too, and they are read back as they were; the scale’s key is kept by its name', () => {
  const picks: DrillPicks = {
    playing: 'scale',
    spider: { pattern: { order: '2413', strings: [0, 2, 0, 2], reverse: false, mirror: true }, fret: 7, notes: 'sixteenths', bpm: 92 },
    scale: { box: 4, pattern: 'thirds', key: keyNamed('B♭'), notes: 'quarters', bpm: 120 },
    ladder: false,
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
    spider: { pattern: { order: '2413', strings: [0, 1, 0, 1], reverse: true, mirror: false }, fret: 2, notes: 'sixteenths', bpm: 92 },
    scale: DEFAULT_PICKS.scale,
    ladder: false,
    advanced: true,
    orders: ['2413'],
  });
  expect(sanitizePicks({ pattern: '1324', fret: 7 }), 'picks kept before the ladder could be turned off, or the note value picked').toEqual(spiderPicks({ pattern: simplePattern('1324'), fret: 7 }));
  expect(sanitizePicks({ pattern: '1123', fret: 10, notes: 'halves', ladder: 'no', bpm: 200, advanced: 1, orders: 'none' })).toEqual(DEFAULT_PICKS);
});

test('the picks kept before the walk had patterns read back as that order on one string, the same both ways, nothing else lost', () => {
  expect(sanitizePicks({ pattern: '1423', fret: 2, notes: 'eighths', ladder: false, bpm: 92 })).toEqual({
    playing: 'spider',
    spider: { pattern: { order: '1423', strings: [0, 0, 0, 0], reverse: false, mirror: false }, fret: 2, notes: 'eighths', bpm: 92 },
    scale: DEFAULT_PICKS.scale,
    ladder: false,
    ...SIMPLE,
  });
});

test('a pattern kept mirrored where mirroring plays what reversing does is read back reversed', () => {
  const read = (pattern: string) => sanitizePicks({ spider: { pattern } }).spider.pattern;
  expect(read('1324m')).toEqual({ ...simplePattern('1324'), reverse: true });
  expect(read('1324rm')).toEqual(simplePattern('1324'));
  expect(read('1243.0101m'), 'two strings, the same both ways in the order played').toEqual({ order: '1243', strings: [0, 1, 0, 1], reverse: true, mirror: false });
  expect(read('1234.0101m'), 'two strings that differ both ways: mirrored stays').toEqual({ order: '1234', strings: [0, 1, 0, 1], reverse: false, mirror: true });
});

const spider = (pattern: SpiderPattern, fret: number, notes: NoteValue): DrillExercise => ({ kind: 'spider', pattern, fret, notes });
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
  const twoStrings: SpiderPattern = { order: '1234', strings: [0, 1, 0, 1], reverse: false, mirror: false };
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

test('the keys offered for a scale are the twelve, each once, G major first, then the rest from C', () => {
  expect(DRILL_KEYS.map((key) => key.name)).toEqual(['G', ...KEYS.map((key) => key.name).filter((name) => name !== 'G')]);
  expect(DRILL_KEYS[1].name).toBe('C');
  expect(new Set(DRILL_KEYS.map((key) => key.pc)).size).toBe(12);
});
