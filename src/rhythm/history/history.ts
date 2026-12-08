import { CHORD_MAP } from '../../common/chords/chords.ts';
import { DEFAULTS } from '../../settings/settings.ts';
import { readJson, storageKey, writeJson } from '../../common/storage.ts';
import { timingSummary } from '../rhythm.ts';
import type { BarVerdict, RunResult } from '../rhythm.types.ts';
import type { BarRecord, RhythmRecord, RhythmSummary, RhythmTotals } from './history.types.ts';

/** Rhythm runs, kept in this browser's localStorage: one record per run, oldest first, capped at MAX_RUNS. */
const RUNS_KEY = storageKey('rhythm:v1');
export const MAX_RUNS = 200;
/** How many of the latest runs the History card's totals are over. */
export const RECENT = 10;

const RESULTS: ReadonlySet<string> = new Set<BarVerdict['result']>(['clean', 'silent', 'missing', 'extra', 'stray', 'wrong']);

const isResult = (value: unknown): value is BarVerdict['result'] => typeof value === 'string' && RESULTS.has(value);
const isChordId = (value: unknown): value is string => typeof value === 'string' && CHORD_MAP.has(value);
/** A number, and not NaN or ±Infinity. */
const isFiniteNumber = (value: unknown): value is number => Number.isFinite(value);
/** Anything stored that can have fields. */
const isObject = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null;

/**
 * A run the stage showed the result of, as it's saved (see RhythmRecord).
 * @param started when it started, ms since epoch
 * @param seconds time played, the count-in left out
 */
export function runRecord(result: RunResult, started: number, seconds: number): RhythmRecord {
  return {
    started,
    seconds,
    complete: result.complete,
    progression: result.progression.label,
    pattern: result.pattern.label,
    bpm: result.bpm,
    bars: result.verdicts.map((verdict, i) => ({ chordId: verdict.chordId, result: verdict.result, offsets: result.strums[i].map((s) => s.offset) })),
    extra: result.summary.extra,
  };
}

/** A bar as stored, cleaned up: bad offsets become null (missed), an unknown result 'silent'. Null if it isn't a bar of a known chord. */
function sanitizeBar(raw: unknown): BarRecord | null {
  if (!isObject(raw) || !isChordId(raw.chordId) || !Array.isArray(raw.offsets)) return null;
  return {
    chordId: raw.chordId,
    result: isResult(raw.result) ? raw.result : 'silent',
    offsets: raw.offsets.map((offset) => (isFiniteNumber(offset) ? offset : null)),
  };
}

/**
 * A run as stored (see RhythmRecord), cleaned up: its bars as sanitizeBar leaves them, bad
 * numbers and labels fall back. Null if it isn't a run, or a bar names a chord there isn't.
 */
export function sanitizeRun(raw: unknown): RhythmRecord | null {
  if (!isObject(raw) || !Array.isArray(raw.bars)) return null;
  const bars = raw.bars.map(sanitizeBar).filter((bar) => bar !== null);
  if (bars.length !== raw.bars.length || bars.length === 0) return null;
  const num = (v: unknown, fallback = 0) => (isFiniteNumber(v) ? v : fallback);
  const text = (v: unknown) => (typeof v === 'string' ? v : '');
  return {
    started: num(raw.started),
    seconds: Math.max(0, num(raw.seconds)),
    complete: Boolean(raw.complete),
    progression: text(raw.progression),
    pattern: text(raw.pattern),
    bpm: num(raw.bpm, DEFAULTS.bpm),
    bars,
    extra: Math.max(0, num(raw.extra)),
  };
}

export function loadRuns(): RhythmRecord[] {
  const raw = readJson(RUNS_KEY);
  return Array.isArray(raw) ? raw.map(sanitizeRun).filter((run) => run !== null).slice(-MAX_RUNS) : [];
}

/** Adds a run, and saves them all, the oldest dropped past MAX_RUNS. */
export function addRun(runs: RhythmRecord[], run: RhythmRecord): RhythmRecord[] {
  const next = [...runs, run].slice(-MAX_RUNS);
  writeJson(RUNS_KEY, next);
  return next;
}

/** Deletes every saved Rhythm run. */
export function clearRuns() {
  writeJson(RUNS_KEY, []);
}

/** A saved run's figures, worked out from its offsets as the results worked them out (see timingSummary). */
export function runSummary(run: RhythmRecord): RhythmSummary {
  return {
    ...timingSummary(run.bars.flatMap((bar) => bar.offsets), run.extra),
    bars: run.bars.length,
    clean: run.bars.filter((bar) => bar.result === 'clean').length,
  };
}

/** Totals across runs, for the History card (see RhythmTotals). */
export function historyTotals(runs: RhythmRecord[]): RhythmTotals {
  const recent = runs.slice(-RECENT).map(runSummary);
  const sum = (count: (summary: RhythmSummary) => number) => recent.reduce((total, summary) => total + count(summary), 0);
  const planned = sum((s) => s.planned);
  const bars = sum((s) => s.bars);
  return {
    runs: runs.length,
    seconds: runs.reduce((total, run) => total + run.seconds, 0),
    onBeat: planned ? sum((s) => s.tight + s.close) / planned : null,
    clean: bars ? sum((s) => s.clean) / bars : null,
  };
}
