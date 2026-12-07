import { expect, test } from 'vitest';
import { buildPlan, climb, finished, isClean, ladderKey, LENGTHS, nextLesson, planOf, sanitizeLadder, sanitizeRecord, SPIDER_FRET, START_BPM } from './plan.ts';
import { addDays } from './log/log.ts';
import type { LessonInOrder } from './today.types.ts';
import type { NoteResult } from './timing.types.ts';

const NONE = { boxes: [], lesson: null };

test('each length is filled exactly, a block of each kind at most', () => {
  for (const length of LENGTHS) {
    for (const learned of [NONE, { boxes: [1, 2] as const, lesson: 'scale-climb' as const }]) {
      const plan = buildPlan('2026-12-07', length, { ...learned, boxes: [...learned.boxes] });
      expect(plan.blocks.reduce((sum, b) => sum + b.minutes, 0), `${length} minutes`).toBe(length);
      const kinds = plan.blocks.map((b) => b.kind);
      expect(new Set(kinds).size).toBe(kinds.length);
      expect(kinds.slice(0, 2)).toEqual(['tune', 'spider']);
    }
  }
});

test('the scale comes in once a box is learned; until then the spider walk has its time', () => {
  const without = buildPlan('2026-12-07', 20, NONE);
  expect(without.blocks.map((b) => b.kind)).not.toContain('scale');
  expect(without.blocks.find((b) => b.kind === 'spider')?.minutes).toBe(9);
  const withBox = buildPlan('2026-12-07', 20, { boxes: [1], lesson: null });
  expect(withBox.blocks.find((b) => b.kind === 'scale')).toMatchObject({ box: 1, minutes: 5 });
});

test('from day to day the patterns turn, the boxes learned take turns, and rhythm and the next lesson alternate', () => {
  const days = Array.from({ length: 8 }, (_, i) => buildPlan(addDays('2026-12-07', i), 20, { boxes: [1, 2], lesson: 'scale-climb' }));
  const spider = days.map((p) => p.blocks.find((b) => b.kind === 'spider'));
  expect(new Set(spider.map((b) => b?.kind === 'spider' && b.pattern)).size).toBe(3);
  const scale = days.map((p) => p.blocks.find((b) => b.kind === 'scale')).map((b) => b?.kind === 'scale' && `${b.box} ${b.pattern}`);
  expect(new Set(scale).size).toBe(8); // two boxes × four patterns
  const last = days.map((p) => p.blocks.at(-1)?.kind);
  expect(new Set(last)).toEqual(new Set(['rhythm', 'lesson']));
  expect(last.every((kind, i) => i === 0 || kind !== last[i - 1])).toBe(true);
  // With no lesson left, it's rhythm every day.
  expect(days.map((p) => buildPlan(p.day, 20, { boxes: [1], lesson: null }).blocks.at(-1)?.kind)).toEqual(Array(8).fill('rhythm'));
});

test('the day kept carries how each block went; a new day starts afresh at the same length', () => {
  const kept = { day: '2026-12-07', length: 10, status: { tune: 'done', chords: 'skipped', spider: 'nope' }, counted: false };
  const record = sanitizeRecord(kept, '2026-12-07');
  expect(record).toEqual({ day: '2026-12-07', length: 10, status: { tune: 'done', chords: 'skipped' }, counted: false });
  const plan = planOf(record, NONE);
  expect(plan.blocks.map((b) => b.status)).toEqual(['done', 'todo', 'skipped', 'todo']);
  expect(finished(plan)).toBe(false);
  expect(finished(planOf({ ...record, status: { tune: 'done', spider: 'done', chords: 'skipped', rhythm: 'done' } }, NONE))).toBe(true);
  expect(finished(planOf({ ...record, status: { tune: 'skipped', spider: 'skipped', chords: 'skipped', rhythm: 'skipped' } }, NONE))).toBe(false);
  expect(sanitizeRecord(kept, '2026-12-08')).toEqual({ day: '2026-12-08', length: 10, status: {}, counted: false });
  expect(sanitizeRecord(null, '2026-12-08').length).toBe(20);
});

test('the next lesson is on the path last worked on, else the major scale', () => {
  const order: LessonInOrder[] = [
    { id: 'barre-basics', path: 'barre-chords' },
    { id: 'two-strings', path: 'barre-chords' },
    { id: 'scale-basics', path: 'major-scale' },
    { id: 'scale-hand', path: 'major-scale' },
  ];
  expect(nextLesson(order, {})).toBe('scale-basics');
  expect(nextLesson(order, { 'barre-basics': '2026-12-01T10:00:00Z' })).toBe('two-strings');
  expect(nextLesson(order, { 'barre-basics': '2026-12-01T10:00:00Z', 'scale-basics': '2026-12-02T10:00:00Z' })).toBe('scale-hand');
  expect(nextLesson(order, { 'scale-basics': '1', 'scale-hand': '2' })).toBe('barre-basics');
  expect(nextLesson(order, { 'barre-basics': '1', 'two-strings': '2', 'scale-basics': '3', 'scale-hand': '4' })).toBeNull();
});

test('the tempo ladder climbs a step after two clean runs in a row, and drops a step after a messy one', () => {
  let rung = { bpm: START_BPM, clean: 0 };
  rung = climb(rung, true);
  expect(rung).toEqual({ bpm: 60, clean: 1 });
  rung = climb(rung, true);
  expect(rung).toEqual({ bpm: 64, clean: 0 });
  rung = climb(climb(rung, true), false);
  expect(rung).toEqual({ bpm: 60, clean: 0 });
  expect(climb({ bpm: 40, clean: 0 }, false).bpm).toBe(40);
  expect(climb({ bpm: 160, clean: 1 }, true).bpm).toBe(160);
  expect(sanitizeLadder({ 'spider:1234': { bpm: 72, clean: 1 }, bad: { bpm: 'fast' }, 'scale:1:threes': { bpm: 500, clean: 0 } })).toEqual({
    'spider:1234': { bpm: 72, clean: 1 },
  });
});

test('each spider pattern climbs its own rung, and so does each fret and note value but the usual ones; each box in each pattern too', () => {
  const keys = [
    ladderKey({ kind: 'spider', pattern: '1324', fret: SPIDER_FRET, notes: 'eighths' }),
    ladderKey({ kind: 'spider', pattern: '1423', fret: SPIDER_FRET, notes: 'eighths' }),
    ladderKey({ kind: 'spider', pattern: '1324', fret: 1, notes: 'eighths' }),
    ladderKey({ kind: 'spider', pattern: '1324', fret: 9, notes: 'eighths' }),
    ladderKey({ kind: 'spider', pattern: '1324', fret: SPIDER_FRET, notes: 'quarters' }),
    ladderKey({ kind: 'spider', pattern: '1324', fret: 9, notes: 'sixteenths' }),
    ladderKey({ kind: 'scale', box: 2, pattern: 'threes' }),
    ladderKey({ kind: 'scale', box: 2, pattern: 'thirds' }),
  ];
  expect(new Set(keys).size).toBe(keys.length);
  expect(keys[0], 'from the usual fret, in eighths: the key kept before frets and note values could be picked').toBe('spider:1324');
});

test('a run is clean with nine notes in ten right and within 60 ms of the click', () => {
  const note = { string: 0, fret: 5, midi: 45, at: 0 };
  const played = (offset: number, midi = 45): NoteResult => ({ note, heard: { at: offset, midi, lag: 0.1 } });
  const run = (bad: NoteResult) => [...Array(9).fill(played(0.02)), bad];
  expect(isClean(run(played(0.08)))).toBe(true); // one late
  expect(isClean([...run(played(0.08)).slice(1), played(0, 47)])).toBe(false); // one late and one wrong
  expect(isClean([...run(played(0.02)).slice(2), { note, heard: null }, { note, heard: null }])).toBe(false); // two missed
  expect(isClean([])).toBe(false);
});
