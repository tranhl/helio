import { readJson, storageKey, writeJson } from '../../common/storage.ts';
import { judgeGrades, noteValuesFor, SPIDER_FRET, START_BPM } from '../../today/plan.ts';
import { patternCode, readPattern, SCALE_PATTERNS } from '../../today/exercises.ts';
import { BOX_NUMBERS, KEYS } from '../../learn/scale/scale.ts';
import { gradeHeard, gradeNote } from '../../today/timing.ts';
import { readRepeats, repeatRun } from '../repeats.ts';
import type { FinishedRun, NoteGrade } from '../../today/timing.types.ts';
import type { StageRun } from '../../today/today.types.ts';
import type { DrillExercise } from '../drills.types.ts';
import type { DrillPlayed, DrillRecord, DrillSummary, DrillTotals, PlayedDrill } from './history.types.ts';

/** Spider walks and scales played to the end in Drills, kept in this browser's localStorage: one record per run, oldest first, capped at MAX_RUNS. */
const RUNS_KEY = storageKey('drill-runs:v1');
export const MAX_RUNS = 200;
/** How many of the latest runs the History card's totals are over. */
export const RECENT = 10;

/** A number, and not NaN or ±Infinity. */
const isFiniteNumber = (value: unknown): value is number => Number.isFinite(value);
/** Anything stored that can have fields. */
const isObject = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null;

/** A number as stored, or the default. */
const num = (v: unknown, fallback = 0) => (isFiniteNumber(v) ? v : fallback);

/** What was played, as it's saved (see DrillPlayed): a walk's pattern as a word, a scale's key as its name. */
const playedRecord = (played: PlayedDrill): DrillPlayed =>
  played.kind === 'spider'
    ? { kind: 'spider', pattern: patternCode(played.pattern), fret: played.fret }
    : { kind: 'scale', box: played.box, pattern: played.pattern, key: played.key.name };

/** A spider walk or a scale played to the end, as it's saved (see DrillRecord): each note as it was graded on the stage (see gradeNote); its times through from 2 up (see readRepeats). */
export function runRecord({ started, plan, results, extras }: FinishedRun, played: PlayedDrill): DrillRecord {
  return {
    ...playedRecord(played),
    started,
    seconds: plan.notes.length * plan.slot,
    notes: played.notes,
    bpm: plan.bpm,
    ladder: played.ladder,
    today: played.today,
    offsets: results.map(({ note, heard }) => (heard ? heard.at - note.at : null)),
    wrong: results.flatMap((result, i) => (gradeNote(result) === 'wrong' ? [i] : [])),
    extras: extras.length,
    ...readRepeats(played.repeats),
  };
}

/**
 * What a stored run played, read back (see DrillPlayed); null if it doesn't read back. A run kept
 * before Drills played scales has no kind: it's a spider walk.
 */
function readPlayed(raw: Record<string, unknown>): DrillPlayed | null {
  if (raw.kind === 'scale') {
    const box = BOX_NUMBERS.find((b) => b === raw.box);
    const pattern = SCALE_PATTERNS.find((p) => p === raw.pattern);
    const key = KEYS.find((k) => k.name === raw.key);
    return box && pattern && key ? { kind: 'scale', box, pattern, key: key.name } : null;
  }
  const pattern = raw.kind === undefined || raw.kind === 'spider' ? readPattern(raw.pattern) : null;
  return pattern ? { kind: 'spider', pattern: patternCode(pattern), fret: num(raw.fret, SPIDER_FRET) } : null;
}

/**
 * A run as stored (see DrillRecord), cleaned up: bad offsets become null (not heard), a wrong
 * note that isn't one of them is dropped, bad numbers fall back, and times through that aren't
 * from 2 to MAX_REPEATS are once (see readRepeats). Null if it isn't a run: what
 * it played doesn't read back (a walk's pattern, see readPattern; a scale's box, pattern or key),
 * its note value isn't one it's played in (see noteValuesFor), or it has no notes.
 */
export function sanitizeRun(raw: unknown): DrillRecord | null {
  if (!isObject(raw) || !Array.isArray(raw.offsets) || raw.offsets.length === 0) return null;
  const played = readPlayed(raw);
  const notes = played && noteValuesFor(played).find((n) => n === raw.notes);
  if (!played || !notes) return null;
  const offsets = raw.offsets.map((offset) => (isFiniteNumber(offset) ? offset : null));
  return {
    ...played,
    started: num(raw.started),
    seconds: Math.max(0, num(raw.seconds)),
    notes,
    bpm: num(raw.bpm, START_BPM),
    ladder: Boolean(raw.ladder),
    today: Boolean(raw.today),
    offsets,
    wrong: Array.isArray(raw.wrong) ? raw.wrong.filter((i) => Number.isInteger(i) && i >= 0 && i < offsets.length) : [],
    extras: Math.max(0, num(raw.extras)),
    ...readRepeats(raw.repeats),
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

/** What a saved run played, as Drills plays it; null for a pattern or key that doesn't read back (never, for a run sanitizeRun kept). */
function exerciseOf(record: DrillRecord): DrillExercise | null {
  if (record.kind === 'scale') {
    const key = KEYS.find((k) => k.name === record.key);
    return key ? { kind: 'scale', box: record.box, pattern: record.pattern, key, notes: record.notes } : null;
  }
  const pattern = readPattern(record.pattern);
  return pattern ? { kind: 'spider', pattern, fret: record.fret, notes: record.notes } : null;
}

/**
 * A saved run played several times through, as its stage read it (see repeatRun), so that History
 * can draw it a time through at a time; null for one played once, or one whose notes don't match
 * what it played as Drills plays it now (as a walk saved before its pattern played more notes).
 */
export function repeatsOf(record: DrillRecord): StageRun | null {
  const exercise = record.repeats ? exerciseOf(record) : null;
  const run = exercise && repeatRun(exercise, record.repeats ?? 1).run;
  return run && run.notes.length === record.offsets.length ? run : null;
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
