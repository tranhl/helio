/** The Drills view's types (see drills.svelte.ts). */
import type { SpiderPattern } from '../today/today.types.ts';

/** The frets the spider walk can start from in Drills. */
export type DrillFret = 1 | 3 | 5 | 7 | 9;

/** What the player picked, kept between visits. */
export interface DrillPicks {
  pattern: SpiderPattern;
  fret: DrillFret;
  /** On the tempo ladder: each run played at the rung's tempo, and climbing it. */
  ladder: boolean;
  /** The tempo played at off the ladder. */
  bpm: number;
}
