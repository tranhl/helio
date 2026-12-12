import { expect, test } from 'vitest';
import { DEFAULT_PICKS, keptPicks, ladderRows, sanitizePicks } from './drills.ts';
import { simplePattern } from '../today/exercises.ts';
import type { DrillExercise } from './drills.types.ts';
import type { SpiderPattern } from '../today/today.types.ts';

const SIMPLE = { advanced: false, orders: [] };

test('the picks kept are read back, and any that are not a choice are the default', () => {
  expect(sanitizePicks(null), 'the spider walk in quarters, from fret 5, on the ladder').toEqual({
    pattern: { order: '1234', strings: [0, 0, 0, 0], reverse: false, mirror: false },
    fret: 5,
    notes: 'quarters',
    ladder: true,
    bpm: 60,
    advanced: false,
    orders: [],
  });
  expect(sanitizePicks('junk')).toEqual(DEFAULT_PICKS);
  expect(sanitizePicks({ pattern: '1423', fret: 9 }).fret, 'any fret from 1 to 9').toBe(9);
  expect(sanitizePicks({ pattern: '1123', fret: 10, notes: 'halves', ladder: 'no', bpm: 200, advanced: 1, orders: 'none' })).toEqual(DEFAULT_PICKS);
  expect(sanitizePicks({ pattern: '1324', fret: '7', bpm: 90.5 })).toEqual({ ...DEFAULT_PICKS, pattern: simplePattern('1324') });
  expect(sanitizePicks({ fret: 0 }).fret).toBe(5);
  expect(sanitizePicks({ fret: 4.5 }).fret).toBe(5);
  expect(sanitizePicks({ pattern: '1324', fret: 7 }), 'picks kept before the ladder could be turned off, or the note value picked').toEqual({
    ...DEFAULT_PICKS,
    pattern: simplePattern('1324'),
    fret: 7,
  });
});

test('the picks kept before the walk had patterns read back as that order on one string, the same both ways, nothing else lost', () => {
  expect(sanitizePicks({ pattern: '1423', fret: 2, notes: 'eighths', ladder: false, bpm: 92 })).toEqual({
    pattern: { order: '1423', strings: [0, 0, 0, 0], reverse: false, mirror: false },
    fret: 2,
    notes: 'eighths',
    ladder: false,
    bpm: 92,
    ...SIMPLE,
  });
});

test('a pattern, the editor shown and the orders of the player own are kept, and read back as they were', () => {
  const picks = {
    ...DEFAULT_PICKS,
    pattern: { order: '2413', strings: [0, 2, 0, 2], reverse: false, mirror: true } as SpiderPattern,
    advanced: true,
    orders: ['2413' as const, '3142' as const],
  };
  const kept = JSON.parse(JSON.stringify(keptPicks(picks)));
  expect(kept.pattern, 'the pattern as a word').toBe('2413.0202m');
  expect(sanitizePicks(kept)).toEqual(picks);
  expect(sanitizePicks({ ...kept, orders: ['2413', '1234', '2413', '1123', 7] }).orders, 'a common order, one kept twice, or one that is not an order, is dropped').toEqual(['2413']);
});

test('a pattern kept mirrored where mirroring plays what reversing does is read back reversed', () => {
  expect(sanitizePicks({ pattern: '1324m' }).pattern).toEqual({ ...simplePattern('1324'), reverse: true });
  expect(sanitizePicks({ pattern: '1324rm' }).pattern).toEqual(simplePattern('1324'));
  expect(sanitizePicks({ pattern: '1243.0101m' }).pattern, 'two strings, the same both ways in the order played').toEqual({ order: '1243', strings: [0, 1, 0, 1], reverse: true, mirror: false });
  expect(sanitizePicks({ pattern: '1234.0101m' }).pattern, 'two strings that differ both ways: mirrored stays').toEqual({ order: '1234', strings: [0, 1, 0, 1], reverse: false, mirror: true });
});

test('the ladders listed are those climbed and the one picked, read back from the keys: by order, then shape, then the way back, then fret, then note value', () => {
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
    'scale:1:straight': { bpm: 80, clean: 0, messy: 0 }, // not a drill
  };
  const spider = (pattern: SpiderPattern, fret: number, notes: DrillExercise['notes']): DrillExercise => ({ kind: 'spider', pattern, fret, notes });
  const twoStrings: SpiderPattern = { order: '1234', strings: [0, 1, 0, 1], reverse: false, mirror: false };
  const picked = spider(simplePattern('1234'), 7, 'sixteenths');
  expect(ladderRows(rungs, picked)).toEqual([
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
  expect(ladderRows(rungs, today).filter((row) => row.current), 'the one picked, climbed, is listed once').toEqual([{ exercise: today, rung: { bpm: 88, clean: 0, messy: 0 }, current: true, today: true }]);
  expect(ladderRows(rungs, today)).toHaveLength(7);

  expect(ladderRows({}, today), 'nothing climbed: the one picked alone').toEqual([{ exercise: today, rung: { bpm: 60, clean: 0, messy: 0 }, current: true, today: true }]);

  // On one string, mirroring plays what reversing does: listed as its ladder is kept, reversed. Both together are Today's.
  const mirrored = spider({ ...simplePattern('1324'), mirror: true }, 5, 'eighths');
  expect(ladderRows({}, mirrored)).toEqual([{ exercise: spider({ ...simplePattern('1324'), reverse: true }, 5, 'eighths'), rung: { bpm: 60, clean: 0, messy: 0 }, current: true, today: false }]);
  const both = spider({ ...simplePattern('1324'), reverse: true, mirror: true }, 5, 'eighths');
  expect(ladderRows(rungs, both).filter((row) => row.current)).toEqual([{ exercise: today, rung: { bpm: 88, clean: 0, messy: 0 }, current: true, today: true }]);
});
