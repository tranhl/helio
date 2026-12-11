import { readJson, storageKey, writeJson } from '../../common/storage.ts';
import { judgeGrades, NOTE_VALUES, SPIDER_FRET, START_BPM } from '../../today/plan.ts';
import { patternCode, readPattern } from '../../today/exercises.ts';
import { gradeHeard, gradeNote } from '../../today/timing.ts';
import type { FinishedRun, NoteGrade } from '../../today/timing.types.ts';
import type { DrillRecord, DrillSummary, DrillTotals, PlayedWalk } from './history.types.ts';

/** Spider walks played to the end, kept in this browser's localStorage: one record per run, oldest first, capped at MAX_RUNS. */
const RUNS_KEY = storageKey('drill-runs:v1');
export const MAX_RUNS = 200;
/** How many of the latest runs the History card's totals are over. */
export const RECENT = 10;

/** A number, and not NaN or ±Infinity. */
const isFiniteNumber = (value: unknown): value is number => Number.isFinite(value);
/** Anything stored that can have fields. */
const isObject = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null;

/** A walk played to the end, as it's saved (see DrillRecord): each note as it was graded on the stage (see gradeNote). */
export function runRecord({ started, plan, results, extras }: FinishedRun, { pattern, fret, notes, ladder, today }: PlayedWalk): DrillRecord {
  return {
    started,
    seconds: plan.notes.length * plan.slot,
    pattern: patternCode(pattern),
    fret,
    notes,
    bpm: plan.bpm,
    ladder,
    today,
    offsets: results.map(({ note, heard }) => (heard ? heard.at - note.at : null)),
    wrong: results.flatMap((result, i) => (gradeNote(result) === 'wrong' ? [i] : [])),
    extras: extras.length,
  };
}

/**
 * A run as stored (see DrillRecord), cleaned up: bad offsets become null (not heard), a wrong
 * note that isn't one of them is dropped, and bad numbers fall back. Null if it isn't a run: its
 * pattern doesn't read back (see readPattern), its note value isn't one, or it has no notes.
 */
export function sanitizeRun(raw: unknown): DrillRecord | null {
  if (!isObject(raw) || !Array.isArray(raw.offsets) || raw.offsets.length === 0) return null;
  const pattern = readPattern(raw.pattern);
  const notes = NOTE_VALUES.find((n) => n === raw.notes);
  if (!pattern || !notes) return null;
  const offsets = raw.offsets.map((offset) => (isFiniteNumber(offset) ? offset : null));
  const num = (v: unknown, fallback = 0) => (isFiniteNumber(v) ? v : fallback);
  return {
    started: num(raw.started),
    seconds: Math.max(0, num(raw.seconds)),
    pattern: patternCode(pattern),
    fret: num(raw.fret, SPIDER_FRET),
    notes,
    bpm: num(raw.bpm, START_BPM),
    ladder: Boolean(raw.ladder),
    today: Boolean(raw.today),
    offsets,
    wrong: Array.isArray(raw.wrong) ? raw.wrong.filter((i) => Number.isInteger(i) && i >= 0 && i < offsets.length) : [],
    extras: Math.max(0, num(raw.extras)),
  };
}

export function loadRuns(): DrillRecord[] {
  const raw = readJson(RUNS_KEY);
  return Array.isArray(raw) ? raw.map(sanitizeRun).filter((run) => run !== null).slice(-MAX_RUNS) : [];
}

/** Adds a run, and saves them all, the oldest dropped past MAX_RUNS. */
export function addRun(runs: DrillRecord[], run: DrillRecord): DrillRecord[] {
  const next = [...runs, run].slice(-MAX_RUNS);
  writeJson(RUNS_KEY, next);
  return next;
}

/** Deletes every saved Drills run. */
export function clearRuns() {
  writeJson(RUNS_KEY, []);
}

/** Each planned note of a saved run, graded as the stage graded it (see gradeHeard). */
export const runGrades = ({ offsets, wrong }: DrillRecord): NoteGrade[] => offsets.map((offset, i) => gradeHeard(offset, wrong.includes(i)));

/** A saved run's figures, judged from its grades as the stage judged it (see judgeGrades). */
export const runSummary = (run: DrillRecord): DrillSummary => judgeGrades(runGrades(run));

/** Totals across runs, for the History card (see DrillTotals). */
export function historyTotals(runs: DrillRecord[]): DrillTotals {
  const recent = runs.slice(-RECENT).map(runSummary);
  const notes = recent.reduce((total, summary) => total + summary.notes, 0);
  return {
    runs: runs.length,
    seconds: runs.reduce((total, run) => total + run.seconds, 0),
    good: notes ? recent.reduce((total, summary) => total + summary.good, 0) / notes : null,
    clean: recent.length ? recent.filter((summary) => summary.clean).length / recent.length : null,
  };
}
