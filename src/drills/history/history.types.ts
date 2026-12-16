import type { BoxNumber } from '../../learn/scale/scale.types.ts';
import type { NoteValue, RunVerdict, ScalePattern } from '../../today/today.types.ts';
import type { DrillExercise } from '../drills.types.ts';

/**
 * What a saved run played: a spider walk, its pattern as a word (see patternCode) and the fret
 * it's walked from; or a scale box, in a pattern and a key (its name). A run saved before Drills
 * played scales has no kind, and is a spider walk (see sanitizeRun).
 */
export type DrillPlayed = { kind: 'spider'; pattern: string; fret: number } | { kind: 'scale'; box: BoxNumber; pattern: ScalePattern; key: string };

/** What every saved run keeps, whatever was played. */
interface DrillRun {
  /** ms since epoch */
  started: number;
  /** Time played, the count-in left out. */
  seconds: number;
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
  /** Times through, 2 to MAX_REPEATS, the notes of them all in offsets; none, once, as every run saved before was. */
  repeats?: number;
}

/**
 * A spider walk or a scale played to the end, as saved: what was played and what was measured.
 * Its notes' grades and whether it was clean are worked out from it again (see runSummary), so
 * nothing is kept twice.
 */
export type DrillRecord = DrillPlayed & DrillRun;

/** An exercise as it was played (see runRecord): on the ladder or off it, in Today's plan or not, and how many times through. */
export type PlayedDrill = DrillExercise & Pick<DrillRun, 'ladder' | 'today' | 'repeats'>;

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
