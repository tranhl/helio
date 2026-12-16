/** The types of a Drills exercise played several times through (see repeats.ts). */
import type { NeckNote, RunNote, StageRun } from '../today/today.types.ts';

/** What a join plays of the first group of a time through, played after `before`, the last group of the time before: all of it, or what's left of it. */
export type Join = <N extends RunNote>(before: N[], first: N[]) => N[];

/** An exercise as Drills plays it, as many times through as picked (see repeatRun): the run as its stage reads it, and each note's square on the neck. */
export interface Staged {
  run: StageRun;
  neck: NeckNote[];
}
