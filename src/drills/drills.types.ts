/** The Drills view's types (see drills.svelte.ts). */
import type { NoteValue, SpiderPattern } from '../today/today.types.ts';

/** The frets the spider walk can start from in Drills. */
export type DrillFret = 1 | 3 | 5 | 7 | 9;

/** What the player picked, kept between visits. */
export interface DrillPicks {
  pattern: SpiderPattern;
  fret: DrillFret;
  /** How many notes to each click. */
  notes: NoteValue;
  /** On the tempo ladder: each run played at the rung's tempo, and climbing it. */
  ladder: boolean;
  /** The tempo played at off the ladder. */
  bpm: number;
}
