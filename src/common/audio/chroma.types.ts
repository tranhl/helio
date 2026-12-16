import type { Chord } from '../chords/chords.types.ts';
import type { PartialLevels } from './partials.ts';
import type { StringPartials } from './partials.types.ts';

/** How spectra are read and templates built (see TUNING). */
export interface Tuning {
  templateHarmonics: number;
  harmonicRolloff: number;
  compression: number;
  peakRangeDb: number;
  localHalfWidth: number;
  localRatio: number;
}

export type StrictnessName = 'lenient' | 'normal' | 'strict';

/** How strictly a chord is judged (see STRICTNESS); `distorted` once adjusted for the tone (see withTone). */
export interface Strictness {
  label: string;
  minScore: number;
  margin: number;
  minSure: number;
  minString: number;
  maxExtra: number;
  maxHarmonic: number;
  maxBoom: number;
  maxStray: number;
  distorted?: boolean;
}

export type ToneName = 'acoustic' | 'clean' | 'distorted';

export interface Tone {
  label: string;
  distorted: boolean;
}

/**
 * A spectrum's peaks two ways: 12 pitch classes (unit length), and magnitude per semitone from
 * NOTE_LOW. `partials` is the spectrum itself, to look a string's own partials up in.
 */
export interface Spectrum {
  chroma: Float64Array;
  notes: Float64Array;
  partials: PartialLevels;
}

/** A string that sounds, and its note (MIDI). */
export interface StringNote {
  string: number;
  midi: number;
}

/**
 * A string that shouldn't sound, and the notes (MIDI) its open string would add that the chord
 * doesn't make itself: its own note (`open`, null if the chord makes it) and its harmonics.
 */
export interface MutedString {
  string: number;
  open: number | null;
  harmonics: number[];
}

/** What can be checked string by string, from the sound alone (see voicingChecks). */
export interface VoicingChecks {
  own: StringPartials[];
  sounding: StringNote[];
  muted: MutedString[];
  foreign: number[];
  distorted: { muted: MutedString[]; foreign: number[] };
}

/** What a template is built from: a chord of the library, or any voicing with an id. */
export type TemplateSource = Pick<Chord, 'id' | 'notes'> & Partial<Pick<Chord, 'frets'>>;

export interface Template {
  id: string;
  vector: Float64Array;
  voicing: VoicingChecks | null;
  /** The pitch classes it sounds, one bit each (C = bit 0): every voicing of a chord has the same. */
  pitchClasses: number;
}

/**
 * The voicing checked: strings missing or ringing that shouldn't (indices), stray notes (MIDI).
 * `unsure` are the strings that can't be told either way yet: the chord isn't `ok` until they
 * can, but nothing is known to be wrong with them.
 */
export interface VoicingResult {
  ok: boolean;
  missing: number[];
  unsure: number[];
  extra: number[];
  stray: number[];
}

/**
 * A string checked. `sure` is how sure it is that the string rings (see StringEar.weigh), or on a
 * distorted tone how loud its note is. `rings` says that's as sure as the level asks, and `silent`
 * that it surely doesn't ring: between the two, it can't be told yet.
 */
export interface StringHeard {
  string: number;
  sure: number;
  rings: boolean;
  silent: boolean;
}

/** How well the chroma matches a chord: cosine similarity, 0–1. */
export interface Ranked {
  id: string;
  score: number;
}

/** A chord judged (see judgeChroma); `chordOk`: the chroma matches, whatever the strings. */
export interface Judgement extends VoicingResult {
  chordOk: boolean;
  targetScore: number;
  best: Ranked;
  ranked: Ranked[];
}

/** A voicing the sound fits: its template's id, its strings that don't ring (indices), and those it can't tell about yet. */
export interface VoicingMatch {
  id: string;
  missing: number[];
  unsure: number[];
}

/**
 * A voicing heard (see hearVoicing): whether nothing was out of place, how well the chord
 * matched (0–1), and `alike`, the other voicings of the chord the sound fits just as well.
 */
export interface VoicingHeard extends VoicingMatch {
  placed: boolean;
  score: number;
  alike: VoicingMatch[];
}
