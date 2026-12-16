/**
 * Tells which strings of a chord are ringing, from what only they can make (see partials.ts).
 *
 * No one partial can be relied on. A guitar's body takes the energy out of notes near its
 * resonances (around 100 and 200 Hz) in a third of a second, a mic with little low end loses the
 * low ones, and the place a string is plucked silences some harmonics. An Em's open G string is
 * at 196 Hz, right where most bodies resonate: its note is soon gone while its harmonics ring
 * on. So every partial a string has to itself is weighed, and the weights are added up, as a
 * naive Bayes classifier does: how loud the partial is gives the logarithm of how much likelier
 * that level is from a string ringing than from one silent. The weights were learned from
 * strums whose strings are known (npm run fuzz:learn).
 *
 * Looking for a known chord's notes at their own harmonics is score-informed transcription
 * (Ewert, Wang, Müller and Sandler, ISMIR 2016), and adding up a note's harmonics to say whether
 * it is there is harmonic summation (Klapuri, ISMIR 2006).
 */
import type { PartialLevels } from './partials.ts';
import type { Harmonic, StringPartials } from './partials.types.ts';
import type { Spectrum } from './chroma.types.ts';
import type { EarFrame } from './string-ear.types.ts';

/**
 * The weight of a partial's level, for a string's note, its 2nd harmonic, its 3rd, and the
 * rest: over 0 says the string rings, under 0 that it doesn't. A step is 3 dB against the
 * loudest in band: the first is anything under −51 dB, the last anything over −3 dB.
 */
const WEIGHTS = [
  [-4, -4, -4, -3.25, -2.14, -1.41, -0.33, 0.79, 1.69, 2.56, 3.67, 4, 4, 4, 4, 4, 4, 4],
  [-4, -4, -4, -3.71, -2.42, -1.42, -0.29, 0.92, 1.91, 2.98, 3.94, 4, 4, 4, 4, 4, 4, 4],
  [-4, -4, -2.96, -1.94, -1.05, 0.55, 1.7, 3.06, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4],
  [-2.77, -0.41, 0.18, 0.79, 1.38, 2.16, 2.78, 3.74, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4],
];
export const WEIGHT_ROWS = 4;
export const WEIGHT_STEPS = 18;
/** Which row of the weights a harmonic takes. */
export const weightRow = (h: number) => Math.min(h, WEIGHT_ROWS) - 1;
/** Which step of its row a level (0–1) takes. */
export const weightStep = (level: number) => Math.max(0, Math.min(WEIGHT_STEPS - 1, Math.floor((20 * Math.log10(level + 1e-5) + 54) / 3)));
/**
 * The most that a string's 4th harmonic and up can add between them. An amp driven even a little
 * makes faint notes up there, so on their own they don't prove that a string rings.
 */
const HIGH_MOST = 0.5;

/** The evidence is blended over frames, so that one odd frame doesn't change the answer: the share of it kept as each frame comes. */
const KEEP = 0.7;
/** Frames weighed. Any older would count for under 3%. */
const FRAMES = 10;
/**
 * A frame counts once the audio in it begins this long (seconds) after the strum was picked up.
 * Before that it holds the attack: a string that is deadened sounds for that moment, and the
 * chord before may still be in it.
 */
const AFTER_ATTACK = 0.03;
/**
 * Strums closer together than this (seconds) leave no time to hear each one by itself. They are
 * heard as one: only the first is waited out.
 */
const APART = 0.65;

/** Whether a string rings, in one frame: its own partials' weights, added up. */
function evidence(levels: PartialLevels, partials: Harmonic[]): number {
  let low = 0;
  let high = 0;
  for (const partial of partials) {
    const weight = WEIGHTS[weightRow(partial.h)][weightStep(levels.at(partial))];
    if (partial.h < WEIGHT_ROWS) low += weight;
    else high += weight;
  }
  return low + Math.min(HIGH_MOST, high);
}

export class StringEar {
  /** The latest frame's note spectrum (see analyseSpectrum), or null in quiet. */
  notes: Float64Array | null = null;
  #heard: PartialLevels[] = []; // the frames that count, newest last
  #struck = -Infinity; // the strum being heard: the first, of strums close together
  #latest = -Infinity; // the last strum

  /** An ear that has heard just this: one spectrum, judged on its own. */
  static of({ notes, partials }: Spectrum): StringEar {
    const ear = new StringEar();
    ear.notes = notes;
    ear.#heard = [partials];
    return ear;
  }

  /** A microphone frame. */
  frame({ time, span, onset, notes, partials }: EarFrame) {
    const newest = time + span / 2;
    if (onset) {
      if (newest >= this.#latest + APART) {
        this.#struck = newest;
        this.#heard = [];
      }
      this.#latest = newest;
    }
    this.notes = notes;
    if (!partials) this.#heard = [];
    else if (newest - span >= this.#struck + AFTER_ATTACK) this.#heard = [...this.#heard.slice(1 - FRAMES), partials];
  }

  /** Whether there is anything to go by yet. Not until the strike is over. */
  get hears(): boolean {
    return this.#heard.length > 0;
  }

  /** Forgets what was heard: from here on, the sound is another chord's. */
  clear() {
    this.#heard = [];
  }

  /**
   * How sure it is that each of these strings rings, in their order: over 0 it probably does,
   * under 0 it probably doesn't, and each 1 makes it e times as likely. Null until a frame counts.
   */
  weigh(strings: StringPartials[]): number[] | null {
    const [first, ...rest] = this.#heard;
    if (!first) return null;
    return strings.map(({ partials }) => rest.reduce((sure, levels) => KEEP * sure + (1 - KEEP) * evidence(levels, partials), evidence(first, partials)));
  }
}
