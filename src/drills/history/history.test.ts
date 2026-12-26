// @vitest-environment happy-dom
import { assert, expect, test } from 'vitest';
import { judgeRun, SPIDER_FRET, START_BPM } from '../../today/plan.ts';
import { gradeNote, planRun } from '../../today/timing.ts';
import { KEYS } from '../../learn/scale/scale.ts';
import { MAX_RUNS, addRun, clearRuns, historyTotals, loadRuns, repeatsOf, runGrades, runRecord, runSummary, sanitizeRun } from './history.ts';
import type { FinishedRun, NoteResult } from '../../today/timing.types.ts';
import type { DrillRecord } from './history.types.ts';

const KEY = 'helio:drill-runs:v1';

/** Runs `fn` against empty storage, then puts back whatever was there. */
async function withCleanStorage(fn: () => void | Promise<void>) {
  const saved = localStorage.getItem(KEY);
  try {
    localStorage.removeItem(KEY);
    await fn();
  } finally {
    if (saved === null) localStorage.removeItem(KEY);
    else localStorage.setItem(KEY, saved);
  }
}

const STARTED = 1_700_000_000_000;
/** Five notes up the A string from fret 5, in eighths at 120 bpm: a note every 0.25 s. */
const PLAN = planRun([5, 6, 7, 8, 7].map((fret) => ({ string: 1, fret })), { bpm: 120, perBeat: 2 });

/** The notes of PLAN heard as `played` has them: seconds from each note's time (+ late), null for one not heard; a pitch a semitone up where `wrong`. */
const heardAs = (played: (number | null)[], wrong: number[] = []): NoteResult[] =>
  PLAN.notes.map((note, i) => {
    const offset = played[i];
    return { note, heard: offset === null ? null : { at: note.at + offset, midi: note.midi + (wrong.includes(i) ? 1 : 0), level: 0.1, lag: 0.1 } };
  });

/** A note 16 ms late, one 47 ms early, one 94 ms late, a wrong note 16 ms late, and one not heard (offsets exact in binary). */
const MIXED = heardAs([1 / 64, -3 / 64, 6 / 64, 1 / 64, null], [3]);

const finished = (results: NoteResult[], extras = 0): FinishedRun => ({
  started: STARTED,
  plan: PLAN,
  results,
  extras: Array.from({ length: extras }, (_, i) => ({ at: 2 + i, midi: 50, level: 0.1, lag: 0.1 })),
});

const walk = { kind: 'spider', pattern: { order: '1324', strings: [0, 1, 0, 1], reverse: true, mirror: false, upTheNeck: false }, fret: 7, notes: 'eighths' } as const;

/** A saved walk of ten notes, each `offset` from its time. */
const sampleRun = (overrides: Partial<Extract<DrillRecord, { kind: 'spider' }>> = {}, offset: number | null = 0): DrillRecord => ({
  kind: 'spider',
  started: STARTED,
  seconds: 11,
  pattern: '1324',
  fret: SPIDER_FRET,
  notes: 'eighths',
  bpm: 100,
  ladder: true,
  today: false,
  offsets: Array(10).fill(offset),
  wrong: [],
  extras: 0,
  ...overrides,
});

test('a walk is saved as what was played and what was measured: each note’s offset, and the ones at the wrong pitch', () => {
  expect(runRecord(finished(MIXED, 2), { ...walk, ladder: false, today: true })).toEqual({
    kind: 'spider',
    started: STARTED,
    seconds: 1.25,
    pattern: '1324.0101r',
    fret: 7,
    notes: 'eighths',
    bpm: 120,
    ladder: false,
    today: true,
    offsets: [1 / 64, -3 / 64, 6 / 64, 1 / 64, null],
    wrong: [3],
    extras: 2,
  });
});

test('a saved run gives back the grades and the verdict the stage showed', () => {
  const nine = (last: number | null, wrong: number[] = []) => heardAs([0.01, 0.02, -0.01, 0, 0.02, -0.02, 0.01, 0, 0.01, last], wrong);
  const runs = {
    mixed: MIXED,
    'clean, one late': nine(0.08),
    'clean, one not heard': nine(null),
    'not clean, one late and one wrong': nine(0.08, [0]),
    'none heard': heardAs([null, null, null, null, null]),
  };
  for (const [name, results] of Object.entries(runs)) {
    const saved = sanitizeRun(JSON.parse(JSON.stringify(runRecord(finished(results), { ...walk, ladder: true, today: false }))));
    assert(saved, `${name}: reads back`);
    expect(runGrades(saved), `${name}: each note's grade`).toEqual(results.map(gradeNote));
    expect({ ...runSummary(saved), step: null }, `${name}: the verdict, before any step of the ladder`).toEqual(judgeRun(results));
  }

  // As the requirement has them: within 30 ms, within 60, late, the wrong note, not heard; two in five isn't clean.
  expect(runGrades(runRecord(finished(MIXED), { ...walk, ladder: true, today: false }))).toEqual(['tight', 'close', 'late', 'wrong', 'missed']);
  expect(runSummary(runRecord(finished(MIXED), { ...walk, ladder: true, today: false }))).toEqual({ notes: 5, good: 2, clean: false });
  expect(runSummary(sampleRun({ offsets: [...Array(9).fill(0), 0.08] }))).toEqual({ notes: 10, good: 9, clean: true });
});

test('runs are cleaned up when read back', () => {
  expect(sanitizeRun(null)).toEqual(null);
  expect(sanitizeRun('a run')).toEqual(null);
  expect(sanitizeRun(sampleRun({ offsets: [] })), 'no notes').toEqual(null);
  expect(sanitizeRun({ ...sampleRun(), offsets: 0.01 }), 'offsets not a list').toEqual(null);
  for (const pattern of ['1123', '1234.0000', '1234.1212', 'spider', 1234, undefined]) expect(sanitizeRun({ ...sampleRun(), pattern }), `pattern ${pattern}`).toEqual(null);
  expect(sanitizeRun({ ...sampleRun(), notes: 'halves' }), 'a note value there isn’t').toEqual(null);

  const run = sanitizeRun({
    ...sampleRun(),
    started: 'yesterday',
    seconds: -4,
    pattern: '2413.0102rm',
    fret: 'high',
    bpm: 'fast',
    ladder: 'yes',
    today: 0,
    offsets: [0.01, 'x', null, {}, -0.2],
    wrong: [1, 1.5, -1, 5, 'x', 4],
    extras: null,
    note: 'not kept',
  });
  assert(run, 'a run with bad fields is still a run');
  expect(run).toEqual({
    kind: 'spider',
    started: 0,
    seconds: 0,
    pattern: '2413.0102rm',
    fret: SPIDER_FRET,
    notes: 'eighths',
    bpm: START_BPM,
    ladder: true,
    today: false,
    offsets: [0.01, null, null, null, -0.2],
    wrong: [1, 4],
    extras: 0,
  });
});

test('a walk saved before its pattern played more notes is read back with the notes it was played with', () => {
  // Reversed on one string, the walk was 44 notes till its high e was played both ways; it's 48 now.
  const before = sampleRun({ pattern: '1234r', offsets: Array(44).fill(0) });
  const run = sanitizeRun(JSON.parse(JSON.stringify(before)));
  assert(run, 'it reads back');
  expect(runGrades(run), 'a grade, and a tick, for each of its notes').toHaveLength(44);
  expect(runSummary(run)).toEqual({ notes: 44, good: 44, clean: true });
});

test('a walk up the neck is saved as its pattern word, u in it, and read back; a word of a walk never committed is not a run', () => {
  const record = runRecord(finished(MIXED), { ...walk, pattern: { ...walk.pattern, upTheNeck: true }, ladder: true, today: true });
  expect(record).toMatchObject({ kind: 'spider', pattern: '1324.0101ru', fret: 7 });
  expect(sanitizeRun(JSON.parse(JSON.stringify(record)))).toEqual(record);
  // c and a string at the end of the word, kept by a version of the walk never committed.
  expect(sanitizeRun({ ...record, pattern: '1324.0101c2' })).toEqual(null);
});

test('a run saved before Drills played scales has no kind: it is read back as the spider walk it was', () => {
  const { kind: _kind, ...kept } = sampleRun({ pattern: '2413.0102rm', fret: 7 });
  expect(kept, 'as saved then').not.toHaveProperty('kind');
  expect(sanitizeRun(JSON.parse(JSON.stringify(kept)))).toEqual(sampleRun({ pattern: '2413.0102rm', fret: 7 }));
  expect(sanitizeRun({ ...kept, pattern: 'thirds' }), 'a pattern that is not a walk’s').toEqual(null);
});

test('a scale is saved as its box, its pattern and its key by name, and read back; one whose box, pattern or key does not read back is not a run', () => {
  const scale = { kind: 'scale', box: 4, pattern: 'thirds', key: KEYS.find((key) => key.name === 'B♭')!, notes: 'eighths' } as const;
  const record = runRecord(finished(MIXED, 1), { ...scale, ladder: true, today: false });
  expect(record).toEqual({
    kind: 'scale',
    box: 4,
    pattern: 'thirds',
    key: 'B♭',
    started: STARTED,
    seconds: 1.25,
    notes: 'eighths',
    bpm: 120,
    ladder: true,
    today: false,
    offsets: [1 / 64, -3 / 64, 6 / 64, 1 / 64, null],
    wrong: [3],
    extras: 1,
  });
  expect(sanitizeRun(JSON.parse(JSON.stringify(record))), 'read back as it was').toEqual(record);
  expect(sanitizeRun({ ...record, pattern: 'threes', notes: 'triplets' }), 'in threes, in triplets').toEqual({ ...record, pattern: 'threes', notes: 'triplets' });
  expect(sanitizeRun({ ...record, notes: 'triplets' }), 'triplets are a scale in threes’ alone: in thirds it is not a run').toEqual(null);
  expect(sanitizeRun({ ...sampleRun({ pattern: '1234' }), notes: 'triplets' }), 'nor the walk in triplets').toEqual(null);
  expect(runSummary(record), 'judged as a walk is').toEqual({ notes: 5, good: 2, clean: false });
  const broken: [string, unknown][] = [
    ['box', 6],
    ['box', '4'],
    ['pattern', 'fives'],
    ['pattern', '1324'],
    ['key', 'H'],
    ['key', 'Bb'],
    ['key', undefined],
    ['kind', 'arpeggio'],
    ['kind', undefined],
  ];
  for (const [field, value] of broken) expect(sanitizeRun({ ...record, [field]: value }), `${field} ${String(value)}`).toEqual(null);
  expect(historyTotals([record, sampleRun()]).runs, 'counted with the walks').toBe(2);
});

test('runs are saved in this browser, the newest kept up to the cap', async () => {
  await withCleanStorage(() => {
    expect(loadRuns()).toEqual([]);
    let runs = addRun([], sampleRun());
    runs = addRun(runs, sampleRun({ today: true, started: STARTED + 1 }));
    expect(loadRuns(), 'reloads what was saved').toEqual(runs);

    localStorage.setItem(KEY, JSON.stringify([sampleRun(), { pattern: 'nope', notes: 'eighths', offsets: [0] }, sampleRun({ started: 5 })]));
    expect(loadRuns().map((r) => r.started), 'a stored run that isn’t one is dropped').toEqual([STARTED, 5]);
    localStorage.setItem(KEY, '{not json');
    expect(loadRuns(), 'corrupt storage reads as empty').toEqual([]);

    runs = [];
    for (let i = 0; i < MAX_RUNS + 5; i++) runs = addRun(runs, sampleRun({ started: i }));
    expect(runs.length).toEqual(MAX_RUNS);
    expect(loadRuns().map((r) => r.started)).toEqual(runs.map((r) => r.started));
    expect([runs[0].started, runs[MAX_RUNS - 1].started], 'oldest dropped first').toEqual([5, MAX_RUNS + 4]);

    clearRuns();
    expect(loadRuns()).toEqual([]);
  });
});

test('totals: every run’s time, and the notes right and in time and the clean runs over the last 10 runs', () => {
  expect(historyTotals([])).toEqual({ runs: 0, seconds: 0, good: null, clean: null });
  // Two old runs with nothing heard, then ten: eight with every note in time, two with half their notes not heard.
  const old = [sampleRun({}, null), sampleRun({}, null)];
  const half = sampleRun({ seconds: 4, offsets: [0, 0, 0, 0, 0, null, null, null, null, null] });
  const recent = [...Array.from({ length: 8 }, () => sampleRun()), half, half];
  expect(historyTotals([...old, ...recent])).toEqual({ runs: 12, seconds: 10 * 11 + 2 * 4, good: (8 * 10 + 2 * 5) / (10 * 10), clean: 8 / 10 });
});

test('a run played several times through is saved with its times through, and read back; one played once is saved as runs always were', () => {
  const plain = { kind: 'spider', pattern: { order: '1234', strings: [0, 0, 0, 0], reverse: false, mirror: false, upTheNeck: false }, fret: 5, notes: 'eighths' } as const;
  const once = runRecord(finished(MIXED), { ...plain, ladder: true, today: false });
  expect(once, 'once through: no times through kept').not.toHaveProperty('repeats');
  expect(runRecord(finished(MIXED), { ...plain, ladder: true, today: false, repeats: 1 })).toEqual(once);
  const four = runRecord(finished(MIXED), { ...plain, ladder: true, today: false, repeats: 4 });
  expect(four).toEqual({ ...once, repeats: 4 });
  expect(sanitizeRun(JSON.parse(JSON.stringify(four))), 'read back').toEqual(four);
  for (const repeats of [0, 1, 9, 2.5, '3', null]) expect(sanitizeRun({ ...four, repeats }), `times through ${repeats}: once`).toEqual(once);
});

test('a run played several times through is drawn a time through at a time in History, rebuilt from what it played; one played once, or whose notes no longer match, is drawn whole', () => {
  const walkTwice = sampleRun({ pattern: '1234', fret: 5, offsets: Array(84).fill(0), repeats: 2 });
  const run = repeatsOf(walkTwice);
  expect(run?.repeats.map((repeat) => [repeat.notes.length, repeat.lead]), 'the plain walk twice: 44, then 40 from the A string').toEqual([
    [44, 0],
    [40, 4],
  ]);
  expect(repeatsOf(sampleRun({ pattern: '1234', fret: 5, offsets: Array(44).fill(0) })), 'once through').toEqual(null);
  expect(repeatsOf({ ...walkTwice, offsets: Array(88).fill(0) }), 'notes that no longer match').toEqual(null);
  const scaleThrice: DrillRecord = { ...sampleRun({ offsets: Array(33 + 32 + 32).fill(null), repeats: 3 }), kind: 'scale', box: 1, pattern: 'straight', key: 'G' };
  expect(repeatsOf(scaleThrice)?.repeats.map((repeat) => repeat.notes.length)).toEqual([33, 32, 32]);
  expect(runSummary(scaleThrice), 'judged over the whole run').toEqual({ notes: 97, good: 0, clean: false });
});

test('runs played several times through are kept beside those saved before, each read back as it was', async () => {
  await withCleanStorage(() => {
    const before = sampleRun({ started: 1 });
    const twice = sampleRun({ started: 2, pattern: '1234', fret: 5, offsets: Array(84).fill(0), repeats: 2 });
    localStorage.setItem(KEY, JSON.stringify([before, twice]));
    expect(loadRuns()).toEqual([before, twice]);
    expect(loadRuns()[0]).not.toHaveProperty('repeats');
  });
});
