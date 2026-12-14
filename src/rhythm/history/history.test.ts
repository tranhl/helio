// @vitest-environment happy-dom
import { assert, expect, test } from 'vitest';
import { DEFAULTS } from '../../settings/settings.ts';
import { PATTERNS, PROGRESSIONS, timingSummary } from '../rhythm.ts';
import { leanText } from '../text.ts';
import { exportData } from '../../trainer/history/history.ts';
import { MAX_RUNS, addRun, clearRuns, historyTotals, loadRuns, runRecord, runSummary, sanitizeRun } from './history.ts';
import type { BarVerdict, MatchedStrum, RunResult } from '../rhythm.types.ts';
import type { RhythmRecord } from './history.types.ts';
import type { DrillRecord } from '../../drills/history/history.types.ts';

const KEY = 'helio:rhythm:v1';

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

const pop = PROGRESSIONS[0]; // G – D – Em – C
const quarters = PATTERNS[1];

/** A bar of quarter notes at 120 bpm, its strums `offsets` from the beat. */
const quarterBar = (bar: number, offsets: (number | null)[]): MatchedStrum[] =>
  offsets.map((offset, i) => ({ bar, slot: i * 2, dir: 'D', at: bar * 2 + i * 0.5, offset }));

/**
 * A run stopped after two bars, as the stage shows it: G clean, with a strum 90 ms late and one
 * missed; D with a string not sounding, a strum 70 ms early; and one strum heard between beats.
 */
function stoppedRun(): RunResult {
  const strums = [quarterBar(0, [0.01, -0.04, 0.09, null]), quarterBar(1, [0.02, -0.07, 0, 0.05])];
  const verdicts: BarVerdict[] = [
    { index: 0, chordId: 'G', result: 'clean', detail: null },
    { index: 1, chordId: 'D', result: 'missing', detail: [0] },
  ];
  const summary = timingSummary(strums.flat().map((s) => s.offset), 1);
  return { complete: false, progression: pop, pattern: quarters, bpm: 120, summary, verdicts, strums };
}

const STARTED = 1_700_000_000_000;

/** A saved run of `bars` bars of quarters, each strum `offset` from the beat, every bar clean or none. */
const sampleRun = (overrides: Partial<RhythmRecord> = {}, offset: number | null = 0, clean = true): RhythmRecord => ({
  started: STARTED,
  seconds: 8,
  complete: true,
  progression: pop.label,
  pattern: quarters.label,
  bpm: 120,
  bars: pop.chords.map((chordId) => ({ chordId, result: clean ? 'clean' : 'wrong', offsets: [offset, offset, offset, offset] })),
  extra: 0,
  ...overrides,
});

test('a run is saved as what was measured: each bar and its strums, as the results showed them', () => {
  expect(runRecord(stoppedRun(), STARTED, 5.2)).toEqual({
    started: STARTED,
    seconds: 5.2,
    complete: false,
    progression: 'G – D – Em – C',
    pattern: 'Quarter notes',
    bpm: 120,
    bars: [
      { chordId: 'G', result: 'clean', offsets: [0.01, -0.04, 0.09, null] },
      { chordId: 'D', result: 'missing', offsets: [0.02, -0.07, 0, 0.05] },
    ],
    extra: 1,
  });
});

test('a saved run gives back the figures its results showed', () => {
  const result = stoppedRun();
  const saved = sanitizeRun(JSON.parse(JSON.stringify(runRecord(result, STARTED, 5.2))));
  assert(saved, 'a saved run reads back');
  const summary = runSummary(saved);

  // Within 60 ms: 0.01, −0.04, 0.02, 0, 0.05; not 0.09, −0.07 or the missed one.
  expect(summary).toMatchObject({ planned: 8, heard: 7, missed: 1, extra: 1, tight: 3, close: 2, onBeat: 5 / 8, bars: 2, clean: 1 });
  expect(leanText(summary.lean), 'leaning +9 ms, as the results put it').toEqual({ value: '+9 ms', label: 'right on the beat' });

  // As the results panel shows it: strums on the beat, clean bars, the lean and how steady.
  expect([summary.onBeat, summary.lean, summary.spread]).toEqual([result.summary.onBeat, result.summary.lean, result.summary.spread]);
  expect(`${summary.clean}/${summary.bars}`).toEqual(`${result.verdicts.filter((v) => v.result === 'clean').length}/${result.verdicts.length}`);
});

test('runs are cleaned up when read back', () => {
  expect(sanitizeRun(null)).toEqual(null);
  expect(sanitizeRun('a run')).toEqual(null);
  expect(sanitizeRun(sampleRun({ bars: [] })), 'no bars').toEqual(null);
  expect(sanitizeRun({ ...sampleRun(), bars: 'G' }), 'bars not a list').toEqual(null);
  const unknownChord = sampleRun();
  unknownChord.bars[2] = { ...unknownChord.bars[2], chordId: 'H#' };
  expect(sanitizeRun(unknownChord), 'a bar of a chord there isn’t').toEqual(null);
  expect(sanitizeRun({ ...sampleRun(), bars: [{ chordId: 'G' }] }), 'a bar without strums').toEqual(null);

  const run = sanitizeRun({
    ...sampleRun(),
    started: 'yesterday',
    seconds: -4,
    complete: 'yes',
    progression: 7,
    bpm: 'fast',
    extra: null,
    bars: [{ chordId: 'Em', result: 'fine', offsets: [0.01, 'x', null, {}], heard: 3 }],
    note: 'not kept',
  });
  assert(run, 'a run with bad fields is still a run');
  expect(run).toEqual({
    started: 0,
    seconds: 0,
    complete: true,
    progression: '',
    pattern: quarters.label,
    bpm: DEFAULTS.bpm,
    bars: [{ chordId: 'Em', result: 'silent', offsets: [0.01, null, null, null] }],
    extra: 0,
  });
});

test('runs are saved in this browser, the newest kept up to the cap', async () => {
  await withCleanStorage(() => {
    expect(loadRuns()).toEqual([]);
    let runs = addRun([], sampleRun());
    runs = addRun(runs, sampleRun({ complete: false, started: STARTED + 1 }));
    expect(loadRuns(), 'reloads what was saved').toEqual(runs);

    localStorage.setItem(KEY, JSON.stringify([sampleRun(), { bars: [{ chordId: 'nope', offsets: [] }] }, sampleRun({ started: 5 })]));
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

test('totals: every run’s time, and strums on the beat and clean bars over the last 10 runs', () => {
  expect(historyTotals([])).toEqual({ runs: 0, seconds: 0, onBeat: null, clean: null });
  // Two old runs all missed and no bar clean, then ten: eight on the beat with every bar clean,
  // two with every strum 80 ms late and one bar in four clean.
  const old = [sampleRun({}, null, false), sampleRun({}, null, false)];
  const late = sampleRun({ seconds: 4 }, 0.08, false);
  late.bars[0].result = 'clean';
  const recent = [...Array.from({ length: 8 }, () => sampleRun()), late, late];
  expect(historyTotals([...old, ...recent])).toEqual({ runs: 12, seconds: 10 * 8 + 2 * 4, onBeat: (8 * 16) / (10 * 16), clean: (8 * 4 + 2) / (10 * 4) });
});

test('the export holds the Rhythm and Drills runs beside the Chords history and the settings', () => {
  const runs = [sampleRun(), sampleRun({ complete: false })];
  const drills: DrillRecord[] = [
    { kind: 'spider', started: STARTED, seconds: 11, pattern: '1324.0101r', fret: 7, notes: 'eighths', bpm: 96, ladder: false, today: true, offsets: [0.01, null, -0.04], wrong: [2], extras: 1 },
    { kind: 'scale', started: STARTED, seconds: 9, box: 2, pattern: 'thirds', key: 'B♭', notes: 'sixteenths', bpm: 80, ladder: true, today: false, offsets: [0.02, -0.01], wrong: [], extras: 0 },
  ];
  const data = exportData(DEFAULTS, [], {}, runs, drills);
  expect(data).toMatchObject({ app: 'helio', settings: DEFAULTS, runs: [], cards: {}, rhythm: runs, drills });
  const written = JSON.parse(JSON.stringify(data));
  expect(written.rhythm, 'as written to the file').toEqual(runs);
  expect(written.drills, 'as written to the file').toEqual(drills);
});
