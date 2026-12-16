import type { Chord } from '../../src/common/chords/chords.types.ts';
import type { Knobs, Mistake } from '../../src/common/audio/testing/any-guitar.types.ts';
import type { StrictnessName } from '../../src/common/audio/chroma.types.ts';

/** 'right': the chord as it should be; the rest are mistakes with one string (see Mistake). */
export type Kind = 'right' | Mistake['kind'];

/** One strum to judge. Its id says what it is ("Em:silent:G:3") and decides the guitar that plays it, so it can be played again. */
export interface Case {
  id: string;
  chord: Chord;
  kind: Kind;
  mistake: Mistake | null;
}

/** How the judge took a strum. Times are in seconds from the strum, and counts in frames from SETTLED on. */
export interface Outcome {
  id: string;
  /** When the chord counted as played, or null if it never did. */
  accepted: number | null;
  frames: number;
  /** Frames in which each string was called silent, by string (indices 0 to 5). */
  silent: number[];
  /** Frames in which a string was told to be muted, a stray note was heard, or the chord wasn't recognised. */
  extra: number;
  stray: number;
  unrecognised: number;
}

/** Which strums to play. */
export interface Plan {
  /** Chord ids; every chord if empty. */
  chords: string[];
  kinds: Kind[];
  /** One strum in this many. */
  every: number;
  level: StrictnessName;
}

/** What a worker is started with: the work, and which share of it is its own. */
export interface Share<Work> {
  work: Work;
  index: number;
  of: number;
}

/** How many partials read at each step of loudness (see weightStep), by row of the weights, for strings that ring and strings that don't. */
export interface Levels {
  ringing: number[][];
  silent: number[][];
}

/** A strum that the judge gets wrong, and the plainest guitar on which it still does. */
export interface Simplified {
  knobs: Knobs;
  /** The knobs that had to stay as they were, or part of the way: what the mistake needs. */
  needed: (keyof Knobs)[];
}
