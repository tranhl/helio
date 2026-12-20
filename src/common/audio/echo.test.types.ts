import type { EchoCanceller } from './echo.ts';

/** A run with the click coming back through the speakers, as a test has it. */
export interface Scene {
  /** The app's click, right where a pick's attack is listened for, or a pure tone well above it, as the cues are. */
  click?: 'app' | 'tone';
  /** Seconds from a click being played to it reaching the mic's audio, and what the browser says it is. */
  delay?: number;
  reported?: number | null;
  driftPpm?: number;
  /** The share of the room's reflections that shift once the playing starts. */
  movedShare?: number;
  /** How loud the click comes back (1: about as loud as the pick; 0: headphones). */
  loud?: number;
  /** A note played over the first click of the count-in. */
  noteOverFirst?: boolean;
  /** Seconds in at which the click stops coming back: headphones plugged in. */
  stops?: number;
  /** No guitar at all. */
  silent?: boolean;
  /** Seconds in at which some audio is missed, and the echoes are forgotten. */
  gapAt?: number;
  /** Beats played after the four counted in. */
  beats?: number;
  /** The canceller, where one run follows another, and the whole seconds on the audio clock at which this one starts. */
  canceller?: EchoCanceller;
  base?: number;
  /** Each click arrives up to a sample early or late, by chance: the seed, or 0 for none. */
  jitter?: number;
}
