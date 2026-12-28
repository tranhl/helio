/**
 * Single notes timed against a click, for the daily plan's exercises and Drills. Each note
 * picked is spotted as the Rhythm view spots a strum (an onset, pinned down to a few
 * milliseconds by locateOnset); then its pitch is read from the audio just after it began,
 * before the next note can blur it. Times are in seconds from the first beat; the
 * runner (runner.svelte.ts) turns the audio clock into these.
 */
import { gradeStrum } from '../rhythm/rhythm.ts';
import { COARSE_ONSET, OnsetDetector, STRONG_ONSET, locateOnset } from '../common/audio/listener.ts';
import { realMagnitudes } from '../common/audio/fft.ts';
import { STRING_MIDI } from '../common/chords/chords.ts';
import type { Place } from '../learn/scale/scale.types.ts';
import type { BegunNote, HeardNote, NoteGrade, NoteResult, PlannedNote, Tempo, TimerOptions, TimingPlan, TimingSummary } from './timing.types.ts';

/** Seconds after a note begins that its pitch is read from: past the pick's scrape. */
const PITCH_FROM = 0.015;
/** Seconds of audio compared before a note begins and after, and how finely their spectra are read (zero-padded). */
const RISE_SPAN = 0.085;
const RISE_FFT = 16384;
/** The harmonics of each note looked at, and the notes looked for: the guitar's low E up to fret 24 of the high e. */
const HARMONICS = 8;
const LOWEST = 40;
const HIGHEST = 88;
/** Seconds after a note begins that its pitch can be read. */
export const PITCH_READY = PITCH_FROM + RISE_SPAN + 0.001;
/** Seconds after a note during which another onset is taken for the same one. */
const HOLD_OFF = 0.06;
/** Seconds of a note, from where it begins, that its level is taken over: its attack. */
const LEVEL_SPAN = 0.03;
/**
 * One note picked brings less that is new than a strum, above all over another string still
 * ringing: the onset thresholds for strums, scaled down by this.
 */
const NOTE_SHARE = 2 / 3;

/** Clicks that count a run in, the beats before the first. */
export const COUNT_IN = 4;

/** A run of notes, one to each slot from the first beat, at a tempo. */
export function planRun(places: Place[], { bpm, perBeat }: Tempo): TimingPlan {
  const beat = 60 / bpm;
  const slot = beat / perBeat;
  const notes = places.map((place, i): PlannedNote => ({ ...place, midi: STRING_MIDI[place.string] + place.fret, at: i * slot }));
  return { bpm, perBeat, beat, slot, notes, length: (notes.length - 1) * slot };
}

/** Hears notes in audio given a frame at a time, as the microphone delivers it. */
export class NoteTimer {
  readonly heard: HeardNote[] = [];
  #plan: TimingPlan;
  #sampleRate: number;
  #gateDb: number;
  #a4: number;
  #onsets: OnsetDetector;
  #pending: BegunNote[] = []; // notes begun whose pitch can't be read yet
  #last = -Infinity; // when the last note heard began

  constructor(plan: TimingPlan, sampleRate: number, { threshold, gateDb, a4 = 440 }: TimerOptions) {
    this.#plan = plan;
    this.#sampleRate = sampleRate;
    this.#gateDb = gateDb;
    this.#a4 = a4;
    // Up to 3 kHz, as in the Rhythm view. Every frame is looked at: an onset is held off by when the
    // last note began (see hear), so one with no clear start doesn't hide a note just after it.
    this.#onsets = new OnsetDetector(sampleRate, { maxHz: 3000, threshold: threshold * NOTE_SHARE, holdOff: 0 });
  }

  /**
   * The newest audio, ending `end` seconds from the first beat; `voiced` if the listener found
   * it loud enough to judge. Returns the notes it finished hearing.
   */
  hear(samples: Float32Array, end: number, voiced: boolean): HeardNote[] {
    // A note out of silence counts before it fills the frame, as in the Rhythm view.
    const loud = voiced || this.#onsets.newestLevelDb(samples) > this.#gateDb;
    if (this.#onsets.detect(samples, end, loud)) {
      const search = Math.min(0.1, 0.8 * this.#plan.slot); // not back as far as the note before
      const placed = locateOnset(samples, this.#sampleRate, search);
      const before = placed ?? (this.#onsets.lastFlux >= STRONG_ONSET * NOTE_SHARE ? COARSE_ONSET : null);
      // A start found again, in the next frame or as notes still ringing beat, is the same note.
      if (before !== null && end - before > this.#last + HOLD_OFF) {
        this.#last = end - before;
        this.#pending.push({ at: this.#last, placed: placed !== null });
      }
    }
    const done: HeardNote[] = [];
    this.#pending = this.#pending.filter(({ at, placed }) => {
      if (end < at + PITCH_READY) return true;
      done.push({ at, midi: this.#pitch(samples, end, at), level: this.#level(samples, end, at, placed), lag: end - at });
      return false;
    });
    this.heard.push(...done);
    return done;
  }

  /** Moves every time taken so far `by` seconds earlier: the run's clock was that far out (see RunLatency). */
  rebase(by: number): void {
    this.heard.forEach((note, i) => (this.heard[i] = { ...note, at: note.at - by }));
    this.#pending = this.#pending.map((note) => ({ ...note, at: note.at - by }));
    this.#last -= by;
    this.#onsets.last -= by; // the detector holds off by the same clock
  }

  /** How loud a note that began at `at` was as it began (see startLevel). */
  #level(samples: Float32Array, end: number, at: number, placed: boolean): number {
    return startLevel(samples, samples.length - Math.round((end - at) * this.#sampleRate), this.#sampleRate, placed);
  }

  /** The pitch (MIDI) of a note that began at `at`, or null. */
  #pitch(samples: Float32Array, end: number, at: number): number | null {
    const span = Math.round(RISE_SPAN * this.#sampleRate);
    const begins = samples.length - Math.round((end - at) * this.#sampleRate); // the note's first sample
    const from = begins + Math.round(PITCH_FROM * this.#sampleRate);
    if (begins - span < 0 || from + span > samples.length) return null;
    return risenNote(spectrum(samples.subarray(begins - span, begins)), spectrum(samples.subarray(from, from + span)), this.#sampleRate, this.#a4);
  }
}

/**
 * How loud a note is as it begins: the RMS of LEVEL_SPAN from its first sample, `begins`. A pick
 * set down on a string, or a string brushed, is told from a note picked by this (see
 * settings/timing/calibration.ts). A start only put roughly (not `placed`) can be COARSE_ONSET
 * ahead of the note, with silence after it, so its level is taken over that much more: at
 * worst 3 dB under what the note alone would read. 0 if the span has left the audio.
 */
export function startLevel(samples: Float32Array, begins: number, sampleRate: number, placed: boolean): number {
  const span = Math.round((LEVEL_SPAN + (placed ? 0 : COARSE_ONSET)) * sampleRate);
  if (begins < 0 || begins + span > samples.length) return 0;
  let squares = 0;
  for (let i = begins; i < begins + span; i++) squares += samples[i] * samples[i];
  return Math.sqrt(squares / span);
}

const hanns = new Map<number, Float64Array>(); // the Hann window of each length asked for: a cosine a sample was a third of a spectrum's time

function hann(n: number): Float64Array {
  let window = hanns.get(n);
  if (!window) hanns.set(n, (window = Float64Array.from({ length: n }, (_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / n))));
  return window;
}

/** A Hann-windowed magnitude spectrum, zero-padded to RISE_FFT. */
function spectrum(samples: Float32Array): Float64Array {
  const re = new Float64Array(RISE_FFT);
  const n = samples.length;
  const window = hann(n);
  for (let i = 0; i < n; i++) re[i] = samples[i] * window[i];
  const magnitude = new Float64Array(RISE_FFT / 2);
  realMagnitudes(re, magnitude);
  return magnitude;
}

/**
 * The note that began between two spectra: of every note a guitar plays, the one whose
 * harmonics rose most. A note still ringing from before, on a string not yet damped, is in
 * both, so it doesn't count; a plain pitch reading would land between the two.
 */
function risenNote(before: Float64Array, after: Float64Array, sampleRate: number, a4: number): number | null {
  const binHz = sampleRate / RISE_FFT;
  // The rise at a frequency, give or take half a percent: a string's upper harmonics run a little sharp.
  const rise = (hz: number) => {
    const k = hz / binHz;
    const reach = Math.max(1, Math.round(k * 0.005));
    let most = 0;
    for (let j = Math.floor(k) - reach; j <= Math.ceil(k) + reach && j < after.length; j++) most = Math.max(most, after[j] - before[j]);
    return most;
  };
  let best: number | null = null;
  let bestScore = 0;
  for (let midi = LOWEST; midi <= HIGHEST; midi++) {
    const f0 = a4 * 2 ** ((midi - 69) / 12);
    let score = 0;
    for (let h = 1; h <= HARMONICS && h * f0 < sampleRate / 2; h++) score += rise(h * f0);
    if (score > bestScore) [best, bestScore] = [midi, score];
  }
  return best;
}

/**
 * Each planned note with the note heard nearest its time, within half a note either side.
 * The rest are extras: notes heard in the count-in or after the last note's time, and a
 * second note for the same planned note (the further one).
 */
export function matchNotes(plan: TimingPlan, heard: HeardNote[]): { results: NoteResult[]; extras: HeardNote[] } {
  const nearest = new Map<number, HeardNote>();
  const extras: HeardNote[] = [];
  for (const note of heard) {
    const i = Math.round(note.at / plan.slot);
    const held = nearest.get(i);
    if (i < 0 || i >= plan.notes.length) extras.push(note);
    else if (held && Math.abs(held.at - plan.notes[i].at) <= Math.abs(note.at - plan.notes[i].at)) extras.push(note);
    else {
      if (held) extras.push(held);
      nearest.set(i, note);
    }
  }
  return { results: plan.notes.map((note, i) => ({ note, heard: nearest.get(i) ?? null })), extras: extras.toSorted((a, b) => a.at - b.at) };
}

/**
 * How a note went, from what was measured: heard at the wrong pitch, it's the wrong note;
 * otherwise it's graded by how far from its time it was heard (seconds, + late; null if not
 * heard), as a strum is. A run as it's played (gradeNote) and as it's saved (see runGrades) both go by this.
 */
export const gradeHeard = (offset: number | null, wrongPitch: boolean): NoteGrade => (wrongPitch ? 'wrong' : gradeStrum(offset));

export const gradeNote = ({ note, heard }: NoteResult): NoteGrade => gradeHeard(heard ? heard.at - note.at : null, heard !== null && heard.midi !== note.midi);

/** A note played right and within 60 ms of the click: what a run is judged by (see judgeGrades). */
export const rightInTime = (grade: NoteGrade) => grade === 'tight' || grade === 'close';

/** How far each grade is from right and in time: the colours, from green to red. */
const GRADE_RANK: Record<NoteGrade, number> = { tight: 0, close: 1, early: 2, late: 2, wrong: 3, missed: 3 };

/** The worst of some notes' grades, the first of it where two are as bad (late or early, wrong or missed): how a group of them went, at a glance. */
export const worstGrade = (grades: NoteGrade[]): NoteGrade => grades.reduce((worst, grade) => (GRADE_RANK[grade] > GRADE_RANK[worst] ? grade : worst));

const median = (values: number[]) => {
  if (!values.length) return null;
  const sorted = values.toSorted((a, b) => a - b);
  const mid = sorted.length / 2;
  return Number.isInteger(mid) ? (sorted[mid - 1] + sorted[mid]) / 2 : sorted[Math.floor(mid)];
};
const mean = (values: number[]) => (values.length ? values.reduce((sum, v) => sum + v, 0) / values.length : null);
const ms = (seconds: number | null) => (seconds === null ? null : Math.round(seconds * 1000));

export function summarize(results: NoteResult[], extras: HeardNote[]): TimingSummary {
  const found = results.flatMap(({ note, heard }) => (heard ? [{ note, heard, offset: heard.at - note.at }] : []));
  const offsets = found.map((f) => f.offset);
  const average = mean(offsets);
  const spread = average === null ? null : Math.sqrt(mean(offsets.map((o) => (o - average) ** 2)) ?? 0);
  return {
    notes: results.length,
    found: found.length,
    right: found.filter((f) => f.heard.midi === f.note.midi).length,
    medianError: ms(median(offsets.map(Math.abs))),
    meanOffset: ms(average),
    spread: ms(spread),
    medianLag: ms(median(found.map((f) => f.heard.lag))),
    extras: extras.length,
  };
}

