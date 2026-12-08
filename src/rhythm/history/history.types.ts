import type { BarVerdict, TimingSummary } from '../rhythm.types.ts';

/**
 * A Rhythm run, as saved: what was measured. Its strums' grades and the figures the results
 * showed are worked out from it again (see runSummary), so nothing is kept twice.
 */
export interface RhythmRecord {
  /** ms since epoch */
  started: number;
  /** Time played, the count-in left out. */
  seconds: number;
  /** Played to the end, not stopped. */
  complete: boolean;
  /** The progression's and the pattern's labels, for display. */
  progression: string;
  pattern: string;
  bpm: number;
  /** Each bar judged, in order. */
  bars: BarRecord[];
  /** Strums heard that the pattern didn't ask for. */
  extra: number;
}

/** A bar of a saved run: its chord, how the chord went, and each planned strum's offset in seconds (+ = late), null if missed. */
export interface BarRecord {
  chordId: string;
  result: BarVerdict['result'];
  offsets: (number | null)[];
}

/** A saved run's figures (see runSummary): its timing, as the results showed it, and its bars and how many were clean. */
export type RhythmSummary = TimingSummary & { bars: number; clean: number };

/**
 * Totals across the saved runs, for the History card. `onBeat` and `clean`: the share of the
 * strums on the beat and of the bars clean, over the last RECENT runs; null with none.
 */
export interface RhythmTotals {
  runs: number;
  seconds: number;
  onBeat: number | null;
  clean: number | null;
}
