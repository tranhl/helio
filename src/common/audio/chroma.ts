/**
 * Chord recognition: magnitude spectrum → 12-bin chroma (how much of each pitch
 * class is sounding) → cosine similarity against a template built from each
 * chord's exact voicing, harmonics included.
 *
 * Chroma folds octaves together, so a chord with a string left out, or with an extra
 * open string ringing, can still match, and two voicings of one chord (the open G and the
 * barre G) look alike. So the judge also checks the voicing string by string (see
 * `checkVoicing`): that each string rings, by the partials only it can make (string-ear.ts), and
 * that nothing else does, on a spectrum that keeps the octaves apart.
 */
import { MAX_FREQ, MIN_FREQ } from './band.ts';
import { ownPartials, PartialLevels } from './partials.ts';
import { PITCH_NAMES, STRING_MIDI, STRING_NAMES } from '../chords/chords.ts';
import type { StringEar } from './string-ear.ts';
import type {
  Judgement,
  MutedString,
  Ranked,
  Spectrum,
  Strictness,
  StrictnessName,
  StringHeard,
  Template,
  TemplateSource,
  Tone,
  ToneName,
  Tuning,
  VoicingChecks,
  VoicingHeard,
  VoicingMatch,
  VoicingResult,
} from './chroma.types.ts';

export const TUNING: Tuning = {
  templateHarmonics: 8,
  harmonicRolloff: 0.75, // template weight of harmonic h is 1 / h^rolloff
  compression: 0.5, // peak weight is magnitude^compression
  peakRangeDb: 45, // ignore peaks this far below the loudest one
  localHalfWidth: 12, // bins either side used for the local-average test
  localRatio: 1.5, // a peak must stand this far above its neighbourhood
};

export const STRICTNESS: Record<StrictnessName, Strictness> = {
  // minScore: how well the chord itself must match. margin: how far a different chord may
  // out-score it (open voicings that differ by one string can be very close).
  // minSure: how sure it must be that each string rings (see StringEar.weigh).
  // minString: on a distorted tone, how loud each string's own note must be instead, against the loudest note.
  // maxExtra: how loud a string that shouldn't sound may be, against the loudest note.
  // maxHarmonic: the same for its harmonics, which a string ringing in sympathy makes faintly.
  // maxBoom: the same for its own note where an acoustic's body booms (see BOOM), when the
  // chord leaves its harmonics to check (see checkVoicing).
  // maxStray: how loud any note the chord can't make may be (a wrong fret, a wrong chord).
  // Lenient forgives a muffled or missed string, but not an extra one ringing loudly.
  lenient: { label: 'Lenient', minScore: 0.65, margin: 0.06, minSure: -Infinity, minString: 0, maxExtra: 0.15, maxHarmonic: 0.15, maxBoom: 0.2, maxStray: 0.15 },
  normal: { label: 'Normal', minScore: 0.75, margin: 0.035, minSure: 0.5, minString: 0.025, maxExtra: 0.035, maxHarmonic: 0.12, maxBoom: 0.2, maxStray: 0.08 },
  strict: { label: 'Strict', minScore: 0.82, margin: 0.01, minSure: 1, minString: 0.04, maxExtra: 0.025, maxHarmonic: 0.08, maxBoom: 0.15, maxStray: 0.06 },
};

/**
 * A string counts as silent, and the player is told so, only once it is this sure (see
 * StringEar.weigh). Between this and minSure it can't be told yet, and the chord is listened to
 * for longer.
 */
const SILENT = -2;

/** The note spectrum covers C2–C7, by semitone: wide enough for every string's harmonics up to MAX_FREQ. */
export const NOTE_LOW = 36;
export const NOTE_COUNT = 61;
/**
 * Where an acoustic's body booms as a strum lands (its air resonance, about 100 to 120 Hz): A♭2
 * to B♭2. Of the open strings, only the A string's note is there.
 */
const BOOM = [44, 46];
/** Stray notes are only looked for below D6: higher up, harmonics crowd together and noise reads as notes. */
const STRAY_TOP = 86;

export const freqToMidi = (freq: number) => 69 + 12 * Math.log2(freq / 440);
const pitchClass = (midi: number) => ((Math.round(midi) % 12) + 12) % 12;

function normalize(vec: Float64Array): Float64Array {
  let sum = 0;
  for (const v of vec) sum += v * v;
  const norm = Math.sqrt(sum);
  if (norm > 0) for (let i = 0; i < vec.length; i++) vec[i] /= norm;
  return vec;
}

/**
 * In-band (MIN_FREQ–MAX_FREQ) level in dBFS, on the same scale as an RMS reading:
 * a 0 dBFS-peak sine reads about −3 dB.
 */
export function bandLevelDb(mag: Float32Array, sampleRate: number): number {
  const binHz = sampleRate / (mag.length * 2);
  const lo = Math.ceil(MIN_FREQ / binHz);
  const hi = Math.min(mag.length - 1, Math.floor(MAX_FREQ / binHz));
  let sum = 0;
  for (let k = lo; k <= hi; k++) sum += mag[k] * mag[k];
  // Hann window: a sine of amplitude A spreads 1.5 A² over its bins, and its mean square is A²/2.
  return 10 * Math.log10(sum / 3 + 1e-12);
}

/**
 * Picks spectral peaks, estimates how far the guitar is from A440, and folds the
 * peaks into a unit-length 12-bin chroma vector. Returns null if nothing stands out.
 */
export function spectrumToChroma(mag: Float32Array, sampleRate: number, cfg = TUNING): Float64Array | null {
  return analyseSpectrum(mag, sampleRate, cfg)?.chroma ?? null;
}

/**
 * The same peaks, two ways: `chroma` (12 pitch classes, unit length) for telling chords
 * apart, and `notes` (peak magnitude per semitone from NOTE_LOW, octaves kept apart) for
 * checking what shouldn't sound. `partials` reads the spectrum itself, for checking that each
 * string rings. Returns null if nothing stands out.
 */
export function analyseSpectrum(mag: Float32Array, sampleRate: number, cfg = TUNING): Spectrum | null {
  const bins = mag.length;
  const binHz = sampleRate / (bins * 2);
  const kMin = Math.max(2, Math.ceil(MIN_FREQ / binHz));
  const kMax = Math.min(bins - 2, Math.floor(MAX_FREQ / binHz));

  let loudest = 0;
  for (let k = kMin; k <= kMax; k++) if (mag[k] > loudest) loudest = mag[k];
  if (loudest <= 0) return null;
  const floor = loudest * 10 ** (-cfg.peakRangeDb / 20);

  const prefix = new Float64Array(bins + 1);
  for (let k = 0; k < bins; k++) prefix[k + 1] = prefix[k] + mag[k];

  const peaks: { midi: number; weight: number; magnitude: number }[] = [];
  for (let k = kMin; k <= kMax; k++) {
    const m = mag[k];
    if (m < floor || m <= mag[k - 1] || m < mag[k + 1]) continue;
    const lo = Math.max(0, k - cfg.localHalfWidth);
    const hi = Math.min(bins - 1, k + cfg.localHalfWidth);
    const localMean = (prefix[hi + 1] - prefix[lo]) / (hi - lo + 1);
    if (m < localMean * cfg.localRatio) continue;

    // Parabolic interpolation on log magnitude for a sub-bin frequency estimate.
    const a = Math.log(mag[k - 1] + 1e-12);
    const b = Math.log(m + 1e-12);
    const c = Math.log(mag[k + 1] + 1e-12);
    const denom = a - 2 * b + c;
    const offset = denom < 0 ? (0.5 * (a - c)) / denom : 0;
    peaks.push({ midi: freqToMidi((k + offset) * binHz), weight: m ** cfg.compression, magnitude: m });
  }
  if (peaks.length === 0) return null;

  // Tuning: weighted circular mean of each peak's distance from the nearest semitone.
  let x = 0;
  let y = 0;
  for (const { midi, weight } of peaks) {
    const angle = 2 * Math.PI * (midi - Math.round(midi));
    x += weight * Math.cos(angle);
    y += weight * Math.sin(angle);
  }
  const tuning = Math.atan2(y, x) / (2 * Math.PI);

  const chroma = new Float64Array(12);
  const notes = new Float64Array(NOTE_COUNT);
  for (const { midi, weight, magnitude } of peaks) {
    chroma[pitchClass(midi - tuning)] += weight;
    const n = Math.round(midi - tuning) - NOTE_LOW;
    if (n >= 0 && n < NOTE_COUNT) notes[n] += magnitude;
  }
  return { chroma: normalize(chroma), notes, partials: new PartialLevels(mag, binHz, tuning, loudest) };
}

/** Expected chroma for a voicing (MIDI notes), including each string's harmonics. */
export function chordTemplate(notes: number[], cfg = TUNING): Float64Array {
  const template = new Float64Array(12);
  for (const midi of notes) {
    const f0 = 440 * 2 ** ((midi - 69) / 12);
    for (let h = 1; h <= cfg.templateHarmonics; h++) {
      const freq = f0 * h;
      if (freq < MIN_FREQ || freq > MAX_FREQ) continue;
      template[pitchClass(midi + 12 * Math.log2(h))] += 1 / h ** cfg.harmonicRolloff;
    }
  }
  return normalize(template);
}

export function buildTemplates(chords: TemplateSource[], cfg = TUNING): Template[] {
  return chords.map((chord) => ({
    id: chord.id,
    vector: chordTemplate(chord.notes, cfg),
    voicing: chord.frets ? voicingChecks(chord.frets, cfg) : null,
    pitchClasses: chord.notes.reduce((bits, midi) => bits | (1 << pitchClass(midi)), 0),
  }));
}

/** Semitones (MIDI) of a note's harmonics within the analysed band. */
function harmonicsOf(midi: number, cfg = TUNING, first = 1): number[] {
  const out: number[] = [];
  const f0 = 440 * 2 ** ((midi - 69) / 12);
  for (let h = first; h <= cfg.templateHarmonics && f0 * h <= MAX_FREQ; h++) out.push(Math.round(midi + 12 * Math.log2(h)));
  return out;
}

/** The muted string, if any of its notes is left to check. */
const checkable = (muted: MutedString): MutedString[] => (muted.open !== null || muted.harmonics.length ? [muted] : []);

/** Every note a muted string's open string would add that the chord doesn't make. */
export const mutedNotes = ({ open, harmonics }: MutedString): number[] => (open === null ? harmonics : [open, ...harmonics]);

/**
 * What can be checked string by string, from the sound alone:
 * - `own`: the partials that only one string makes (see ownPartials). If they're silent, so is
 *   the string. A string an octave above another (G's top G over its bass G) has none, and
 *   can't be checked: every harmonic of it is one of the lower string's too.
 * - `sounding`: the same by each string's note alone, for a distorted guitar, whose amp makes
 *   partials of its own: strings whose note no other string makes (as a harmonic).
 * - `muted`: strings that shouldn't sound, with the notes their open string would add that
 *   the chord doesn't make itself: its own note, and its next three harmonics.
 * - `foreign`: notes the chord can't make, so any of them ringing is a stray note.
 * - `distorted`: `muted` and `foreign` for a distorted guitar, which makes notes of its own
 *   (see distortionNotes), so fewer can be checked.
 */
export function voicingChecks(frets: number[], cfg = TUNING): VoicingChecks {
  const strings = frets.flatMap((fret, string) => (fret < 0 ? [] : [{ string, midi: STRING_MIDI[string] + fret }]));
  const made = new Set(strings.flatMap(({ midi }) => harmonicsOf(midi, cfg)));
  const sounding = strings.filter(({ string, midi }) =>
    strings.every((other) => other.string === string || !harmonicsOf(other.midi, cfg).includes(midi)),
  );
  const muted = frets.flatMap((fret, string): MutedString[] => {
    if (fret >= 0) return [];
    const [open, ...harmonics] = harmonicsOf(STRING_MIDI[string], cfg).slice(0, 4);
    return checkable({ string, open: made.has(open) ? null : open, harmonics: harmonics.filter((midi) => !made.has(midi)) });
  });
  // Every note the chord makes, harmonics included. A harmonic that falls between two
  // semitones (the 7th, a third of a tone flat) may land in either.
  const allMade = new Set<number>();
  for (const { midi } of strings) {
    const f0 = 440 * 2 ** ((midi - 69) / 12);
    for (let h = 1; f0 * h <= MAX_FREQ; h++) {
      const at = midi + 12 * Math.log2(h);
      allMade.add(Math.round(at));
      const frac = at - Math.floor(at);
      if (frac > 0.25 && frac < 0.75) allMade.add(Math.floor(at)).add(Math.ceil(at));
    }
  }
  const foreign: number[] = [];
  for (let midi = NOTE_LOW; midi < STRAY_TOP; midi++) if (!allMade.has(midi)) foreign.push(midi);
  const fromDistortion = distortionNotes(strings.map((s) => s.midi));
  const distorted = {
    muted: muted.flatMap(({ string, open, harmonics }) =>
      checkable({ string, open: open !== null && fromDistortion.has(open) ? null : open, harmonics: harmonics.filter((midi) => !fromDistortion.has(midi)) }),
    ),
    foreign: foreign.filter((midi) => !fromDistortion.has(midi)),
  };
  return { own: ownPartials(frets), sounding, muted, foreign, distorted };
}

/** Harmonics of each note that distortion mixes (see distortionNotes). */
const DISTORTION_HARMONICS = 3;

/**
 * The notes an overdriven amp adds to these notes. Distortion is a nonlinearity: it mixes
 * every pair of partials into new ones at their sum and difference (intermodulation).
 * A chord played through it rings with notes nobody played, which would read as stray
 * notes. Knowing which chord should be playing, we work out which notes those are and
 * look for strays only among the rest; a string fretted wrong still shows up when its
 * note, or what it mixes into, falls outside them. (Mixes of the first three harmonics of
 * each note, two at a time. Heavier distortion mixes further still and adds notes beyond
 * these; see TONES.)
 */
export function distortionNotes(midis: number[]): Set<number> {
  const partials = midis.flatMap((midi) => {
    const f0 = 440 * 2 ** ((midi - 69) / 12);
    return Array.from({ length: DISTORTION_HARMONICS }, (_, h) => f0 * (h + 1));
  });
  const notes = new Set<number>();
  const add = (hz: number) => {
    if (hz < MIN_FREQ || hz > MAX_FREQ * 1.1) return;
    const at = freqToMidi(hz);
    notes.add(Math.round(at));
    // Between two semitones (equal-tempered notes rarely mix exactly onto one), it may land in either.
    const frac = at - Math.floor(at);
    if (frac > 0.3 && frac < 0.7) notes.add(Math.floor(at)).add(Math.ceil(at));
  };
  for (let i = 0; i < partials.length; i++) {
    for (let j = i; j < partials.length; j++) {
      add(partials[i] + partials[j]);
      add(Math.abs(partials[i] - partials[j]));
    }
  }
  return notes;
}

/**
 * The guitar's sound: an acoustic, a clean electric, or a distorted one. On a distorted tone the
 * strings are checked around the notes the distortion itself adds (see distortionNotes): right
 * chords still pass, but fewer mistakes can be heard, and the heavier the distortion the fewer.
 */
export const TONES: Record<ToneName, Tone> = {
  acoustic: { label: 'Acoustic', distorted: false },
  clean: { label: 'Clean', distorted: false },
  distorted: { label: 'Distorted', distorted: true },
};

/** A strictness level, adjusted for the guitar's tone. */
export const withTone = (level: Strictness, tone: ToneName): Strictness => (TONES[tone]?.distorted ? { ...level, distorted: true } : level);

/** How loud a note is in the note spectrum, against the loudest (0–1). */
function noteLevels(notes: Float64Array): (midi: number) => number {
  let loudest = 0;
  for (const v of notes) if (v > loudest) loudest = v;
  return (midi) => (notes[midi - NOTE_LOW] ?? 0) / (loudest || 1);
}

/**
 * Each string that can be checked, and whether it rings, as far as the ear can tell (see
 * StringHeard). An overdriven amp makes partials that no string did, so on a distorted tone each
 * string's own note is gone by instead. Null if nothing has been heard long enough to say.
 */
function stringsHeard(ear: StringEar, voicing: VoicingChecks, level: Strictness): StringHeard[] | null {
  if (level.distorted) {
    const at = noteLevels(ear.notes ?? new Float64Array(NOTE_COUNT));
    return voicing.sounding.map(({ string, midi }) => ({ string, sure: at(midi), rings: at(midi) >= level.minString, silent: at(midi) < level.minString }));
  }
  const sure = ear.weigh(voicing.own);
  return sure && voicing.own.map(({ string }, i) => ({ string, sure: sure[i], rings: sure[i] >= level.minSure, silent: sure[i] < Math.min(SILENT, level.minSure) }));
}

/**
 * Checks the voicing against what the ear has heard: is every string that can be checked
 * sounding, is every muted string quiet, and is nothing ringing that the chord can't make?
 * With `level.distorted` (an overdriven electric guitar; see withTone), the notes the
 * distortion makes of the chord itself count as neither (see distortionNotes).
 *
 * A muted string struck rings like the strings played: at its own note and its harmonics. An
 * acoustic rings at some of those notes with the string unstruck. Its body booms on a low note
 * as the strum lands (see BOOM), with no harmonics, and fades within half a second. An open
 * string rings in sympathy at its harmonics, faintly. So a muted string's harmonics count only
 * over maxHarmonic, and its own note where the body booms only over maxBoom. Where the chord
 * leaves no harmonic of it to check, its own note is all there is to go by: it counts over
 * maxExtra, so that a struck string's note, faint through a thin mic, is still heard.
 */
export function checkVoicing(ear: StringEar | null, voicing: VoicingChecks | null | undefined, level = STRICTNESS.normal): VoicingResult {
  if (!ear?.notes || !voicing) return { ok: true, missing: [], unsure: [], extra: [], stray: [] };
  const at = noteLevels(ear.notes);
  const strings = stringsHeard(ear, voicing, level);
  const missing = (strings ?? []).filter((s) => s.silent).map((s) => s.string);
  // Before anything can be told, every string is in doubt, unless the level doesn't ask.
  const doubted = strings?.filter((s) => !s.rings && !s.silent) ?? (level.minSure > -Infinity ? voicing.own : []);
  const unsure = doubted.map((s) => s.string);
  const { muted, foreign } = level.distorted ? voicing.distorted : voicing;
  const booms = (open: number, harmonics: number[]) => harmonics.length > 0 && open >= BOOM[0] && open <= BOOM[1];
  const rings = ({ open, harmonics }: MutedString) =>
    harmonics.some((midi) => at(midi) > level.maxHarmonic) || (open !== null && at(open) > (booms(open, harmonics) ? level.maxBoom : level.maxExtra));
  const extra = muted.filter(rings).map((s) => s.string);
  // A muted string's notes are its own check's to judge, ringing or not: they are never stray.
  const named = new Set(muted.flatMap(mutedNotes));
  const stray = foreign.filter((midi) => !named.has(midi) && at(midi) > level.maxStray);
  return { ok: !missing.length && !unsure.length && !extra.length && !stray.length, missing, unsure, extra, stray };
}

/** "the A string", "the low E and A strings" */
export function describeStrings(strings: number[]): string {
  const names = strings.map((s) => (s === 0 ? 'low E' : s === 5 ? 'high e' : STRING_NAMES[s]));
  const list = names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}` : names[0];
  return `the ${list} string${names.length > 1 ? 's' : ''}`;
}

/** "a stray F♯", "stray F♯ and B♭" */
export function describeNotes(midis: number[]): string {
  const names = [...new Set(midis.map((m) => PITCH_NAMES[((m % 12) + 12) % 12]))];
  const list = names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}` : names[0];
  return `${names.length > 1 ? '' : 'a '}stray ${list}`;
}

/** Cosine similarity of the chroma with every template, best first. */
export function rankChords(chroma: Float64Array, templates: Template[]): Ranked[] {
  return templates
    .map(({ id, vector }) => {
      let score = 0;
      for (let i = 0; i < 12; i++) score += chroma[i] * vector[i];
      return { id, score };
    })
    .sort((a, b) => b.score - a.score);
}

/**
 * Is `targetId` what's being played? It must match well enough on its own and be
 * (nearly) the best match among all known chords. Given an ear for the strings too, every
 * string that can be checked must also be sounding, and no muted string ringing. With no
 * target (null: no chord on screen), nothing is.
 *
 * Only a different chord can out-score the target: another voicing of the same chord (the
 * open G, for the barre G) makes the same pitch classes, and chroma can't say which voicing
 * it heard. The strings do: that is left to checkVoicing.
 * @returns { ok, chordOk (the chroma matches, whatever the strings), targetScore, best, ranked, missing, unsure, extra, stray }
 */
export function judgeChroma(
  chroma: Float64Array,
  targetId: string | null,
  templates: Template[],
  level = STRICTNESS.normal,
  ear: StringEar | null = null,
): Judgement {
  const ranked = rankChords(chroma, templates);
  const best = ranked[0];
  const template = templates.find((t) => t.id === targetId);
  const target = ranked.find((r) => r.id === targetId) ?? { id: targetId ?? '', score: 0 };
  const sameChord = new Set(templates.filter((t) => t.pitchClasses === template?.pitchClasses).map((t) => t.id));
  const rival = ranked.find((r) => !sameChord.has(r.id));
  const chordOk = target.score >= level.minScore && target.score >= (rival?.score ?? 0) - level.margin;
  const voicing = template?.voicing;
  const strings: VoicingResult = chordOk ? checkVoicing(ear, voicing, level) : { ok: false, missing: [], unsure: [], extra: [], stray: [] };
  return { ...strings, chordOk, targetScore: target.score, best, ranked };
}

/** Whether ranking `a` comes before `b`: the first entry that differs decides, lower first. */
function before(a: number[], b: number[]): boolean {
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return a[i] < b[i];
  return false;
}

/**
 * Which voicing is ringing: one of `candidates`, heard against every template (so that a chord
 * no candidate makes is heard as what it is). Null if no candidate matches as well as judging
 * asks (see judgeChroma), or the strings haven't been heard long enough to say.
 *
 * Several voicings of one chord match its chroma equally (the open G and the barre G at fret
 * 3), so the strings decide: the voicing heard has the fewest notes out of place (a stray note,
 * or a string that shouldn't ring), then the fewest strings it isn't sure ring, then the surest
 * of its least sure string (the open E's low E and B are missing from the E shape at fret 12, however leniently
 * strings are checked). `placed` says nothing was out of place. A string that doesn't ring
 * (`missing`) doesn't rule a voicing out: a barre takes practice to ring clean.
 *
 * Some voicings the strings can't tell apart: the E shape at fret 8 plays the A shape at fret 3
 * with one more root on top, which the strings below make as a harmonic. Those with as few notes
 * out of place and as many strings surely ringing come in `alike`.
 */
export function hearVoicing(
  chroma: Float64Array,
  ear: StringEar,
  templates: Template[],
  candidates: ReadonlyMap<string, Template>,
  level: Strictness,
): VoicingHeard | null {
  const ranked = rankChords(chroma, templates);
  const floor = Math.max(level.minScore, ranked[0].score - level.margin);
  const heard: (VoicingMatch & { score: number; rank: number[]; pitchClasses: number })[] = [];
  for (const { id, score } of ranked) {
    if (score < floor) break;
    const template = candidates.get(id);
    if (!template?.voicing) continue;
    const { voicing, pitchClasses } = template;
    const strings = stringsHeard(ear, voicing, level);
    if (!strings) return null;
    const { missing, unsure, extra, stray } = checkVoicing(ear, voicing, level);
    const weakest = Math.min(...strings.map((s) => s.sure));
    heard.push({ id, missing, unsure, score, pitchClasses, rank: [extra.length + stray.length, missing.length + unsure.length, -weakest] });
  }
  const best = heard.reduce<(typeof heard)[number] | null>((a, b) => (!a || before(b.rank, a.rank) ? b : a), null);
  if (!best) return null;
  const alike = heard
    .filter((h) => h !== best && h.pitchClasses === best.pitchClasses && h.rank[0] === best.rank[0] && h.rank[1] === best.rank[1])
    .map(({ id, missing, unsure }) => ({ id, missing, unsure }));
  const { id, missing, unsure, score } = best;
  return { id, placed: best.rank[0] === 0, missing, unsure, score, alike };
}
