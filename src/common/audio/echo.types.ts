/** What the microphone hears of one of the app's sounds (see echo.ts). */
export interface Echo {
  /** The sound as it's played, at level 1. */
  dry: Float32Array;
  /** What the mic hears of it at level 1, from a little before it arrives; null until it's been heard. */
  shape: Float32Array | null;
  /** How many times it's been heard and averaged into `shape`. */
  heard: number;
  /** One heard that `shape` didn't explain, kept while `shape` rests on a single hearing: if the next agrees with it, `shape` was wrong. */
  rival: Float32Array | null;
  /** Samples from when it's played to where `shape` begins in what the mic hears, as last heard; null until it's been found. */
  delay: number | null;
  /** How loud it arrives against `shape`, as last heard. */
  gain: number;
  /** How much else there has been in the echo's own sound where it's heard, against the echo (power, 0 = none). */
  noise: number;
  /** How much of it has been where it's expected, lately (1 = all of it): under LOST it's taken as moved or gone. */
  there: number;
  /** When it was last heard (samples on the audio clock). */
  at: number;
  /** Times running it was expected and wasn't there. */
  missing: number;
}

/** One playing of a sound: in the air, or about to be. */
export interface Sounding {
  echo: Echo;
  /** When it's played (samples on the audio clock, not whole) and how loud. */
  at: number;
  level: number;
  /** Whether it was found in the audio by the sound as played, when its echo wasn't known. */
  found: boolean;
  /** What to take out of the audio for it, from sample `from`: as expected while it arrives, as heard once it all has. */
  out: Float32Array | null;
  from: number;
  /** Whether all of it has been heard, and `out` is as it was heard. */
  settled: boolean;
}

/** How one hearing of a sound lines up with a shape. */
export interface Fit {
  /** Where the shape begins in the audio (samples, not whole). */
  start: number;
  /** How loud the shape is in it, and the share of the audio there it explains (0–1). */
  gain: number;
  explained: number;
  /** The energy of the audio there, and of the shape lined up with it. */
  energy: number;
  shapeEnergy: number;
}

/** What the canceller did with the sounds it has finished with, for tests and diagnostics. */
export interface EchoStats {
  /** Sounds learned from, taken out as heard, and found missing. */
  learned: number;
  settled: number;
  missing: number;
}

/** How one playing of a sound was heard, once all of it was in: for diagnostics. */
export interface Hearing {
  /** When it was played (seconds on the audio clock) and how long the sound is. */
  at: number;
  length: number;
  /** The share of the audio there its echo explains, and whether that's enough to take it as found there. */
  explained: number;
  clear: boolean;
  /** How far the delay was moved for it (samples), and how loud it was against what was expected (1 = as expected). */
  off: number;
  loud: number;
  /** The delay from playing it to hearing it (seconds), the drift (parts per million), and how much else has been in its way. */
  delay: number;
  driftPpm: number;
  noise: number;
  /** How much of it has been where it's expected, lately (1 = all of it). */
  there: number;
}
