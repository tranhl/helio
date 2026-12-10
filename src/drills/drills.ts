/** The Drills view's picks, reading them back, and the ladders listed beside the walk. */
import { ladderKey, MAX_BPM, MIN_BPM, NOTE_VALUES, rungOf, SPIDER_FRET, START_BPM, TODAY_NOTES } from '../today/plan.ts';
import { SPIDER_PATTERNS } from '../today/exercises.ts';
import type { DrillExercise, DrillPicks, LadderRow } from './drills.types.ts';
import type { Ladder, Rung } from '../today/today.types.ts';

/** The frets the index finger can start on: the 9th keeps the walk's highest note at the 12th. */
export const MIN_DRILL_FRET = 1;
export const MAX_DRILL_FRET = 9;

export const DEFAULT_PICKS: DrillPicks = { pattern: '1234', fret: SPIDER_FRET, notes: 'quarters', ladder: true, bpm: START_BPM };

const DRILL_FRETS = Array.from({ length: MAX_DRILL_FRET - MIN_DRILL_FRET + 1 }, (_, i) => MIN_DRILL_FRET + i);

/** Every exercise Drills plays, in the order their ladders are listed: by finger order, then fret, then note value. */
const DRILL_EXERCISES: DrillExercise[] = SPIDER_PATTERNS.flatMap((pattern) =>
  DRILL_FRETS.flatMap((fret) => NOTE_VALUES.map((notes) => ({ kind: 'spider' as const, pattern, fret, notes }))),
);

/** A whole number from lo to hi, as stored, or the default. */
const wholeIn = (raw: unknown, lo: number, hi: number, fallback: number) => (Number.isInteger(raw) && Number(raw) >= lo && Number(raw) <= hi ? Number(raw) : fallback);

/** The picks as stored, read back: any that aren't one of the choices are the default. */
export function sanitizePicks(raw: unknown): DrillPicks {
  const picks = typeof raw === 'object' && raw !== null ? (raw as Record<string, unknown>) : {};
  const pattern = SPIDER_PATTERNS.find((p) => p === picks.pattern) ?? DEFAULT_PICKS.pattern;
  const fret = wholeIn(picks.fret, MIN_DRILL_FRET, MAX_DRILL_FRET, DEFAULT_PICKS.fret);
  const notes = NOTE_VALUES.find((n) => n === picks.notes) ?? DEFAULT_PICKS.notes;
  const ladder = typeof picks.ladder === 'boolean' ? picks.ladder : DEFAULT_PICKS.ladder;
  const bpm = wholeIn(picks.bpm, MIN_BPM, MAX_BPM, DEFAULT_PICKS.bpm);
  return { pattern, fret, notes, ladder, bpm };
}

/** Whether a ladder has been climbed: its rung moved off the start, or a clean run played there. */
export const climbed = (rung: Rung) => rung.bpm !== START_BPM || rung.clean > 0;

/** The ladders listed beside the walk: each one climbed, and the one picked whether climbed or not, in a set order. */
export function ladderRows(rungs: Ladder, picked: DrillExercise): LadderRow[] {
  const pickedKey = ladderKey(picked);
  return DRILL_EXERCISES.flatMap((exercise) => {
    const key = ladderKey(exercise);
    const rung = rungOf(rungs, key);
    const current = key === pickedKey;
    return current || climbed(rung) ? [{ exercise, rung, current, today: exercise.fret === SPIDER_FRET && exercise.notes === TODAY_NOTES }] : [];
  });
}
