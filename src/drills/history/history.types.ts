import type { NoteValue, RunVerdict } from '../../today/today.types.ts';
import type { DrillExercise } from '../drills.types.ts';

/**
 * A spider walk played to the end, as saved: what was played and what was measured. Its notes'
 * grades and whether it was clean are worked out from it again (see runSummary), so nothing is kept twice.
 */
export interface DrillRecord {
  /** ms since epoch */
  started: number;
  /** Time played, the count-in left out. */
  seconds: number;
  /** The walk: its pattern as a word (see patternCode), the fret it's walked from, its note value. */
  pattern: string;
  fret: number;
  notes: NoteValue;
  bpm: number;
  /** Played on the tempo ladder; off it, the tempo was the player's. */
  ladder: boolean;
  /** Played in Today's plan, its Drills block under way, not in the Drills view on its own. */
  today: boolean;
  /** Each planned note, in order: how far from its time it was heard, in seconds (+ = late), null if not heard. */
  offsets: (number | null)[];
  /** The notes heard at the wrong pitch, by their place in offsets. */
  wrong: number[];
  /** Notes heard that no planned note took. */
  extras: number;
}

/** A walk as it was played (see runRecord): the exercise, on the ladder or off it, and in Today's plan or not. */
export type PlayedWalk = DrillExercise & Pick<DrillRecord, 'ladder' | 'today'>;

/** A saved run's figures (see runSummary), as the stage said them: its notes, those right and in time, and whether it was clean. */
export type DrillSummary = Omit<RunVerdict, 'step'>;

/**
 * Totals across the saved runs, for the History card. `good`: the share of the notes right and in
 * time over the last RECENT runs; `clean`: the share of those runs that were clean; null with none.
 */
export interface DrillTotals {
  runs: number;
  seconds: number;
  good: number | null;
  clean: number | null;
}
