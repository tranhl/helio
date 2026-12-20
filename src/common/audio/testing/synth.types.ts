/** How a synthesized strum is played and heard (see strum()). Strings are indices, low E = 0. */
export interface StrumOptions {
  sampleRate?: number;
  /** Seconds after the lowest string is struck that the samples start. */
  offset?: number;
  /** How many samples. */
  length?: number;
  /** Milliseconds between one string and the next. */
  strumMs?: number;
  /** How far out of tune. */
  cents?: number;
  noiseDb?: number;
  seed?: number;
  /** A laptop mic's low cut. */
  lowCutHz?: number;
  /** Strings that don't sound, though the chord has them. */
  muted?: number[];
  maxHarmonic?: number;
  /** How hard it's played. */
  level?: number;
  /** How loud the pick's scrape is. */
  pick?: number;
  /** Strings that buzz against a fret, and how much. */
  buzz?: number[];
  buzzAmount?: number;
  /** An electric guitar's amp (see amp()). */
  drive?: number;
  cabHz?: number;
  /** How loud an acoustic's body thumps as the strum lands, and where its air and top resonances are (Hz). */
  body?: number;
  bodyHz?: [number, number];
  /** Open strings left out of the chord that ring along quietly. */
  ringAlong?: number[];
  /** Open strings left out of the chord that ring in sympathy with it, at their harmonics. */
  sympathetic?: number[];
}

/** A sine dying away (see Ringing, and dampedSines()): its frequency, how loud it is as it's struck, its decay a second, its phase at the strike, and the seconds from the strike to the first sample (negative: the strike comes after it). */
export interface DampedSine {
  hz: number;
  amp: number;
  decay: number;
  phase: number;
  since: number;
  sampleRate: number;
}

/** A sine dying away, as dampedSines() steps it: the sample it starts at, its pointer there, and the turn that takes the pointer on a sample. */
export interface Phasor {
  first: number;
  x: number;
  y: number;
  cos: number;
  sin: number;
}

export interface AmpOptions {
  sampleRate?: number;
  drive?: number;
  cabHz?: number;
}

export interface SineOptions {
  sampleRate?: number;
  length?: number;
  amplitude?: number;
}
