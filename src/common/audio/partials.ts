/**
 * What only one string of a chord can make. A string rings at its note and at its harmonics,
 * and in a chord most of those fall on another string's. The ones that don't are its own:
 * sound there comes from that string and no other. The low E of an Em shares its note's second,
 * third and fourth harmonics with the strings above it, but its note and its fifth harmonic
 * are its own.
 */
import { MAX_FREQ, MIN_FREQ } from './band.ts';
import { STRING_MIDI } from '../chords/chords.ts';
import type { Harmonic, StringPartials } from './partials.types.ts';

/** The highest harmonic a string is looked for at: above it, they are faint and crowded. */
const TOP_HARMONIC = 8;
/** The highest harmonic that can hide another string's: high ones still ring loud enough to be taken for it. */
const TOP_HIDING = 24;
/** Closer than this, two partials make one peak in the spectrum: the width of its window, and how far out of tune two strings may be. */
const APART_HZ = 13;
const APART_CENTS = 45;
/** How far from where it should be a partial may read: a string out of tune, or a stiff string's harmonics, a little sharp. */
const REACH_CENTS = 35;
/** A partial counts only if it stands this far over the quiet around it, NEAR bins either side. */
const STANDS = 2;
const NEAR = 14;
const QUIET = 0.4;

const cents = (n: number) => 2 ** (n / 1200);
const hzOf = ({ midi, h }: Harmonic) => h * 440 * 2 ** ((midi - 69) / 12);

/** Each string's own partials in the voicing with these frets: every harmonic in band that no other string's comes near. A string with none is left out. */
export function ownPartials(frets: number[]): StringPartials[] {
  const all = frets.flatMap((fret, string) =>
    fret < 0 ? [] : Array.from({ length: TOP_HIDING }, (_, i) => ({ string, midi: STRING_MIDI[string] + fret, h: i + 1 })).map((p) => ({ ...p, hz: hzOf(p) })),
  );
  const own = all.filter(
    ({ string, h, hz }) =>
      h <= TOP_HARMONIC &&
      hz >= MIN_FREQ &&
      hz <= MAX_FREQ &&
      all.every((other) => other.string === string || Math.abs(other.hz - hz) > Math.max(APART_HZ, hz * (cents(APART_CENTS) - 1))),
  );
  return frets.flatMap((_, string) => {
    const partials = own.filter((p) => p.string === string).map(({ midi, h }) => ({ midi, h }));
    return partials.length ? [{ string, partials }] : [];
  });
}

/** One frame's spectrum, to be read where a string's partials should be. */
export class PartialLevels {
  #mag: Float32Array;
  #binHz: number;
  #tuning: number;
  #loudest: number;
  #read = new Map<number, number>(); // levels already read: voicings share most of their partials

  /**
   * @param mag the magnitude spectrum
   * @param tuning how far the guitar is from A440, in semitones
   * @param loudest the loudest bin in band
   */
  constructor(mag: Float32Array, binHz: number, tuning: number, loudest: number) {
    this.#mag = mag;
    this.#binHz = binHz;
    this.#tuning = tuning;
    this.#loudest = loudest;
  }

  /** How loud a partial is against the loudest in band (0–1): the highest peak near where it should be, or 0 if none stands out there. */
  at(partial: Harmonic): number {
    const key = partial.midi * (TOP_HARMONIC + 1) + partial.h;
    let level = this.#read.get(key);
    if (level === undefined) this.#read.set(key, (level = this.#peak(hzOf(partial) * cents(100 * this.#tuning)) / this.#loudest));
    return level;
  }

  #peak(hz: number): number {
    const mag = this.#mag;
    const centre = hz / this.#binHz;
    const reach = Math.max(1.5, centre * (cents(REACH_CENTS) - 1));
    let top = 0;
    for (let k = Math.ceil(centre - reach); k <= centre + reach; k++) {
      if (mag[k] > mag[k - 1] && mag[k] >= mag[k + 1] && (!top || mag[k] > mag[top])) top = k;
    }
    if (!top) return 0;
    const around = mag.slice(Math.max(0, top - NEAR), top + NEAR + 1).sort();
    return mag[top] < STANDS * around[Math.floor(around.length * QUIET)] ? 0 : mag[top];
  }
}
