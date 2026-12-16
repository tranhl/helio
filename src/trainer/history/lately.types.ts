import type { RunRecord } from './history.types.ts';

/** What is read of a run, saved or in progress: the chords shown, how each went, and what its misses count as. */
export type RunSoFar = Pick<RunRecord, 'mode' | 'limit' | 'chords' | 'results' | 'times'>;

/** How a chord has gone lately. */
export interface Lately {
  /** Its change time: the middle of its last few. Null if none was timed. */
  seconds: number | null;
  /** The last time it came up, it wasn't played. */
  missed: boolean;
}

/** By chord id: only chords that have been scored. */
export type LatelyById = ReadonlyMap<string, Lately>;
