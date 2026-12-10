import { expect, test } from 'vitest';
import { DEFAULT_PICKS, ladderRows, sanitizePicks } from './drills.ts';

test('the picks kept are read back, and any that are not a choice are the default', () => {
  expect(sanitizePicks(null), 'the spider walk in quarters, from fret 5, on the ladder').toEqual({ pattern: '1234', fret: 5, notes: 'quarters', ladder: true, bpm: 60 });
  expect(sanitizePicks('junk')).toEqual(DEFAULT_PICKS);
  expect(sanitizePicks({ pattern: '1423', fret: 2, notes: 'eighths', ladder: false, bpm: 92 })).toEqual({
    pattern: '1423',
    fret: 2,
    notes: 'eighths',
    ladder: false,
    bpm: 92,
  });
  expect(sanitizePicks({ pattern: '1423', fret: 9 }).fret, 'any fret from 1 to 9').toBe(9);
  expect(sanitizePicks({ pattern: '4321', fret: 10, notes: 'halves', ladder: 'no', bpm: 200 })).toEqual(DEFAULT_PICKS);
  expect(sanitizePicks({ pattern: '1324', fret: '7', bpm: 90.5 })).toEqual({ ...DEFAULT_PICKS, pattern: '1324' });
  expect(sanitizePicks({ fret: 0 }).fret).toBe(5);
  expect(sanitizePicks({ fret: 4.5 }).fret).toBe(5);
  expect(sanitizePicks({ pattern: '1324', fret: 7 }), 'picks kept before the ladder could be turned off, or the note value picked').toEqual({ ...DEFAULT_PICKS, pattern: '1324', fret: 7 });
});

test('the ladders listed are those climbed and the one picked, by finger order, then fret, then note value', () => {
  const rungs = {
    'spider:1423@1': { bpm: 120, clean: 1 },
    'spider:1324': { bpm: 88, clean: 0 },
    'spider:1234/quarters': { bpm: 60, clean: 1 },
    'spider:1234@9': { bpm: 60, clean: 0 }, // set back to where it started
    'spider:1324@8/sixteenths': { bpm: 64, clean: 0 },
    'scale:1:straight': { bpm: 80, clean: 0 }, // not a drill
  };
  const picked = { kind: 'spider', pattern: '1234', fret: 7, notes: 'sixteenths' } as const;
  expect(ladderRows(rungs, picked)).toEqual([
    { exercise: { kind: 'spider', pattern: '1234', fret: 5, notes: 'quarters' }, rung: { bpm: 60, clean: 1 }, current: false, today: false },
    { exercise: picked, rung: { bpm: 60, clean: 0 }, current: true, today: false },
    { exercise: { kind: 'spider', pattern: '1324', fret: 5, notes: 'eighths' }, rung: { bpm: 88, clean: 0 }, current: false, today: true },
    { exercise: { kind: 'spider', pattern: '1324', fret: 8, notes: 'sixteenths' }, rung: { bpm: 64, clean: 0 }, current: false, today: false },
    { exercise: { kind: 'spider', pattern: '1423', fret: 1, notes: 'eighths' }, rung: { bpm: 120, clean: 1 }, current: false, today: false },
  ]);

  const today = { kind: 'spider', pattern: '1324', fret: 5, notes: 'eighths' } as const;
  expect(ladderRows(rungs, today), 'the one picked, climbed, is listed once').toEqual([
    { exercise: { kind: 'spider', pattern: '1234', fret: 5, notes: 'quarters' }, rung: { bpm: 60, clean: 1 }, current: false, today: false },
    { exercise: today, rung: { bpm: 88, clean: 0 }, current: true, today: true },
    { exercise: { kind: 'spider', pattern: '1324', fret: 8, notes: 'sixteenths' }, rung: { bpm: 64, clean: 0 }, current: false, today: false },
    { exercise: { kind: 'spider', pattern: '1423', fret: 1, notes: 'eighths' }, rung: { bpm: 120, clean: 1 }, current: false, today: false },
  ]);

  expect(ladderRows({}, today), 'nothing climbed: the one picked alone').toEqual([{ exercise: today, rung: { bpm: 60, clean: 0 }, current: true, today: true }]);
});
