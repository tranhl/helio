/** The Drills view's picks, reading them back, the ladders listed beside the walk, and how a walk's way back is marked. */
import { ladderKey, MAX_BPM, MIN_BPM, NOTE_VALUES, readLadderKey, rungOf, SPIDER_FRET, START_BPM, TODAY_NOTES } from '../today/plan.ts';
import { COMMON_ORDERS, isFingerOrder, isSimple, patternCode, plainest, readPattern, simplePattern } from '../today/exercises.ts';
import type { DrillExercise, DrillPicks, LadderRow } from './drills.types.ts';
import type { Ladder, Rung, SpiderPattern, TimedExercise } from '../today/today.types.ts';

/** The frets the index finger can start on: the 9th keeps the walk's highest note at the 12th. */
export const MIN_DRILL_FRET = 1;
export const MAX_DRILL_FRET = 9;

export const DEFAULT_PICKS: DrillPicks = {
  pattern: simplePattern('1234'),
  fret: SPIDER_FRET,
  notes: 'quarters',
  ladder: true,
  bpm: START_BPM,
  advanced: false,
  orders: [],
};

/** A whole number from lo to hi, as stored, or the default. */
const wholeIn = (raw: unknown, lo: number, hi: number, fallback: number) => (Number.isInteger(raw) && Number(raw) >= lo && Number(raw) <= hi ? Number(raw) : fallback);

/**
 * The picks as stored, read back: any that aren't one of the choices are the default. The
 * pattern is kept as a word (see keptPicks): a finger order alone, as kept before the walk had
 * patterns, is that order on one string. It's read as the plainest that plays its notes.
 */
export function sanitizePicks(raw: unknown): DrillPicks {
  const picks = typeof raw === 'object' && raw !== null ? (raw as Record<string, unknown>) : {};
  const pattern = plainest(readPattern(picks.pattern) ?? DEFAULT_PICKS.pattern);
  const fret = wholeIn(picks.fret, MIN_DRILL_FRET, MAX_DRILL_FRET, DEFAULT_PICKS.fret);
  const notes = NOTE_VALUES.find((n) => n === picks.notes) ?? DEFAULT_PICKS.notes;
  const ladder = typeof picks.ladder === 'boolean' ? picks.ladder : DEFAULT_PICKS.ladder;
  const bpm = wholeIn(picks.bpm, MIN_BPM, MAX_BPM, DEFAULT_PICKS.bpm);
  const advanced = typeof picks.advanced === 'boolean' ? picks.advanced : DEFAULT_PICKS.advanced;
  const orders = Array.isArray(picks.orders) ? [...new Set(picks.orders.filter(isFingerOrder))].filter((order) => !COMMON_ORDERS.includes(order)) : [];
  return { pattern, fret, notes, ladder, bpm, advanced, orders };
}

/** The picks as they're kept: the pattern as a word (see patternCode). */
export const keptPicks = (picks: DrillPicks) => ({ ...picks, pattern: patternCode(picks.pattern) });

/** What changes on a walk's way back, as the stage's line, a ladder's row and a run in the history mark it: each with the icon its switch has in the pattern editor. */
export const waysBack = ({ reverse, mirror }: SpiderPattern) => [
  ...(reverse ? [{ icon: 'reverse', name: 'Reversed', title: 'Reversed on the way back up' } as const] : []),
  ...(mirror ? [{ icon: 'mirror', name: 'Mirrored', title: 'Mirrored on the way back up' } as const] : []),
];

/** Whether a ladder has been climbed: its rung moved off the start, or a run played there that counts towards a step. */
export const climbed = (rung: Rung) => rung.bpm !== START_BPM || rung.clean > 0 || rung.messy > 0;

const isDrill = (exercise: TimedExercise | null): exercise is DrillExercise =>
  exercise?.kind === 'spider' && exercise.fret >= MIN_DRILL_FRET && exercise.fret <= MAX_DRILL_FRET;

/** Where a ladder is listed: by finger order, then shape, then the way back, then fret, then note value. */
const listedAt = ({ pattern, fret, notes }: DrillExercise) =>
  [pattern.order, pattern.strings.join(''), Number(pattern.reverse) + 2 * Number(pattern.mirror), String(fret).padStart(2, '0'), NOTE_VALUES.indexOf(notes)].join(' ');

/**
 * The ladders listed beside the walk: each one climbed, read back from its key, and the one
 * picked whether climbed or not, in a set order. Each is shown as its key has it (see plainest).
 */
export function ladderRows(rungs: Ladder, picked: DrillExercise): LadderRow[] {
  const pickedKey = ladderKey(picked);
  const others = Object.entries(rungs).flatMap(([key, rung]) => {
    const exercise = readLadderKey(key);
    return key !== pickedKey && isDrill(exercise) && climbed(rung) ? [exercise] : [];
  });
  const exercises = [...others, { ...picked, pattern: plainest(picked.pattern) }].toSorted((a, b) => (listedAt(a) < listedAt(b) ? -1 : 1));
  return exercises.map((exercise) => {
    const key = ladderKey(exercise);
    const today = exercise.fret === SPIDER_FRET && exercise.notes === TODAY_NOTES && isSimple(exercise.pattern);
    return { exercise, rung: rungOf(rungs, key), current: key === pickedKey, today };
  });
}
