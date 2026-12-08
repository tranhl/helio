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

/** How a search for a sound not yet heard went: the numbers that decided it (times in seconds after it was played). */
export interface Search {
  /** Where it was looked for. */
  window: [number, number];
  /** Where the best match begins. */
  delay: number;
  /** The share of the audio there the sound as played explains, against the share it must. */
  explained: number;
  needed: number;
  /**
   * How many times over the rest of the search the best match stands out, against how many it
   * must: `standsOut` is null where the rest is silent, `mustStandOut` where the search is
   * narrow enough not to ask.
   */
  standsOut: number | null;
  mustStandOut: number | null;
  found: boolean;
}

/** What a canceller is told and does, as it happens, for diagnostics (see EchoWatch). `dry` is the sound, `at` when it's played (seconds on the audio clock). */
export type EchoEvent =
  | { kind: 'played'; dry: Float32Array; at: number; level: number }
  | { kind: 'calledOff'; dry: Float32Array; at: number; now: number }
  /** Every echo forgotten (see EchoCanceller.reset). */
  | { kind: 'reset' }
  /** A sound not yet heard, looked for by the sound as played. */
  | { kind: 'searched'; dry: Float32Array; at: number; search: Search }
  /** A sound not yet heard, never looked for: by the time a frame held all of where it may start, the start had left it. */
  | { kind: 'late'; dry: Float32Array; at: number; window: [number, number] }
  /** A sound's first hearing, kept as its echo (and not taken out itself), `delay` seconds after it was played. */
  | { kind: 'kept'; dry: Float32Array; at: number; delay: number }
  | { kind: 'heard'; dry: Float32Array; hearing: Hearing }
  /** A sound due, but never in one frame whole: frames came too far apart. Nothing was taken out. */
  | { kind: 'unseen'; dry: Float32Array; at: number }
  /** A sound expected and missing too many times running: its echo forgotten. */
  | { kind: 'forgotten'; dry: Float32Array; at: number };

/** Set as a canceller's `watch`, to be told what it's given and what it does: for diagnostics. */
export interface EchoWatch {
  event(event: EchoEvent): void;
  /** Each frame as it's given, with the delay the canceller was told to expect then (seconds)… */
  given(samples: Float32Array, end: number, latency: number | null): void;
  /** …and once the app's sounds are out of it. The samples are only valid during the call. */
  cleaned(samples: Float32Array, end: number): void;
}

/** What a canceller knows of one sound, now (see EchoCanceller.state). */
export interface SoundState {
  dry: Float32Array;
  /** Whether an echo has been learned, and how many hearings it's averaged over. */
  learned: boolean;
  heard: number;
  /** Seconds from playing it to hearing it, as last heard; null until it's been found. */
  delay: number | null;
  /** How loud it arrives against its echo, how much else has been in its way, and how much of it has been where it's expected, lately (see Echo). */
  gain: number;
  noise: number;
  there: number;
  /** Times running it was expected and wasn't there, and when it was last heard (seconds on the audio clock). */
  missing: number;
  lastHeard: number;
}

/** What a canceller knows, now (see EchoCanceller.state). */
export interface EchoState {
  /** The delay it was last told to expect (seconds), and how fast the delay is drifting (parts per million). */
  latency: number | null;
  driftPpm: number;
  stats: EchoStats;
  sounds: SoundState[];
}
