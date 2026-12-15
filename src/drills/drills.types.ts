/** The Drills view's types (see drills.svelte.ts). */
import type { BoxNumber, Key } from '../learn/scale/scale.types.ts';
import type { FingerOrder, NoteValue, Rung, ScalePattern, SpiderPattern, TimedExercise, WalkGroup, WalkPass } from '../today/today.types.ts';

/** An exercise Drills plays: the spider walk, or a scale box. */
export type DrillExercise = TimedExercise;

export type DrillKind = DrillExercise['kind'];

/** A ladder in the Drills view's list (see ladderRows): the exercise that climbs it, and its rung. */
export interface LadderRow {
  exercise: DrillExercise;
  rung: Rung;
  /** The exercise picked, played next. */
  current: boolean;
  /**
   * The ladder Today climbs too: a spider walk in one of its orders from SPIDER_FRET, or a box
   * learned in G major; either in TODAY_NOTES.
   */
  today: boolean;
}

/** The spider walk as picked. */
export interface SpiderPicks {
  pattern: SpiderPattern;
  /** The fret the index finger starts on, MIN_DRILL_FRET to maxFret: MAX_DRILL_FRET, or a fret lower up the neck. */
  fret: number;
  /** How many notes to each click. */
  notes: NoteValue;
  /** The tempo played at off the ladder. */
  bpm: number;
}

/** The scale as picked. */
export interface ScalePicks {
  box: BoxNumber;
  pattern: ScalePattern;
  key: Key;
  /** How many notes to each click. */
  notes: NoteValue;
  /** The tempo played at off the ladder. */
  bpm: number;
}

/** What the player picked, kept between visits: each exercise remembers its own. */
export interface DrillPicks {
  /** The exercise on the stage. */
  playing: DrillKind;
  spider: SpiderPicks;
  scale: ScalePicks;
  /** On the tempo ladder: each run played at the rung's tempo, and climbing it. */
  ladder: boolean;
  /** The pattern editor shown (see PatternPanel). */
  advanced: boolean;
  /** The orders the player entered in the editor, kept in its list: none of them a common one. */
  orders: FingerOrder[];
}

/** A line of This run's tab (see tabLines): a time across, or on a phone half of one, its groups, and whether it's the rest of one begun on the line before. */
export interface TabLine {
  pass: WalkPass;
  on: boolean;
  groups: WalkGroup[];
}
