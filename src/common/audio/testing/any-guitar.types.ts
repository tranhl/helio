/** A guitar, the hand that strums it, and the mic and room that hear it, in numbers (see anyGuitar). */
export interface Knobs {
  /** Body resonances, Hz: the air inside, the top and the back; and how strongly it resonates (0: not at all). */
  air: number;
  top: number;
  back: number;
  body: number;
  /** How unevenly a string's partials ring, how uneven the mic and room are, and how unequal the strings (dB, one standard deviation). */
  uneven: number;
  room: number;
  balance: number;
  /** The mic loses what is below this (Hz), and the noise under it all (dB). */
  lowCut: number;
  noise: number;
  /** How far out of tune: the whole guitar, and one string from another (cents). */
  cents: number;
  spread: number;
  /** The strum: milliseconds from string to string, upwards or not, and where along the string it's plucked (a share of its length). */
  strumMs: number;
  up: boolean;
  pluck: number;
  /** The body's thump as the strum lands, and how loudly the strings left out ring in sympathy. */
  thump: number;
  sympathy: number;
  /** How fast the strings die away (1: as usual). */
  decay: number;
  /** An amp: how far it's driven (0: none), and where its speaker rolls off (Hz). */
  drive: number;
  cab: number;
}

/**
 * What goes wrong with one string: it's left out, deadened (it sounds for a moment), fretted
 * `by` frets off, or rings open when the chord leaves it out.
 */
export interface Mistake {
  kind: 'silent' | 'deadened' | 'fret' | 'extra';
  string: number;
  by?: number;
}

/** One partial, or anything else that rings: its frequency, loudness, decay a second, phase, and the sample it starts at. */
export interface Ring {
  hz: number;
  amp: number;
  decay: number;
  phase: number;
  from: number;
}
