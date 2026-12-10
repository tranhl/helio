/** The Drills view's types (see drills.svelte.ts). */
import type { FingerOrder, NoteValue, Rung, SpiderPattern, TimedExercise } from '../today/today.types.ts';

/** An exercise Drills plays: the spider walk. */
export type DrillExercise = Extract<TimedExercise, { kind: 'spider' }>;

/** A ladder in the Drills view's list (see ladderRows): the exercise that climbs it, and its rung. */
export interface LadderRow {
  exercise: DrillExercise;
  rung: Rung;
  /** The exercise picked, played next. */
  current: boolean;
  /** The ladder Today's Drills block climbs too: one of its orders from SPIDER_FRET, in TODAY_NOTES. */
  today: boolean;
}

/** What the player picked, kept between visits. */
export interface DrillPicks {
  pattern: SpiderPattern;
  /** The fret the index finger starts on, MIN_DRILL_FRET to MAX_DRILL_FRET. */
  fret: number;
  /** How many notes to each click. */
  notes: NoteValue;
  /** On the tempo ladder: each run played at the rung's tempo, and climbing it. */
  ladder: boolean;
  /** The tempo played at off the ladder. */
  bpm: number;
  /** The pattern editor shown (see PatternPanel). */
  advanced: boolean;
  /** The orders the player entered in the editor, kept in its list: none of them a common one. */
  orders: FingerOrder[];
}
