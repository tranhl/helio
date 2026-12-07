/** Timing single notes: the types (see timing.ts). */
import type { StrumGrade } from '../rhythm/rhythm.types.ts';

/** A note of a run: where it's played, its pitch (MIDI), and when, in seconds from the first beat. */
export interface PlannedNote {
  string: number;
  fret: number;
  midi: number;
  at: number;
}

/** How fast a run goes: clicks a minute, and notes to each click (1 quarter notes, 2 eighths, 4 sixteenths). */
export interface Tempo {
  bpm: number;
  perBeat: number;
}

/** A run of an exercise at one tempo. */
export interface TimingPlan extends Tempo {
  /** Seconds from one click to the next, and from one note to the next. */
  beat: number;
  slot: number;
  notes: PlannedNote[];
  /** Seconds from the first beat to the last note. */
  length: number;
}

/**
 * A note the app heard: when it began (seconds from the first beat), its pitch (MIDI, or
 * null if none was clear), and how long after it began the app knew both.
 */
export interface HeardNote {
  at: number;
  midi: number | null;
  lag: number;
}

/** A planned note, and the note heard for it, if any. */
export interface NoteResult {
  note: PlannedNote;
  heard: HeardNote | null;
}

/** How a note went: as a strum is graded in the Rhythm view, or the wrong note. */
export type NoteGrade = StrumGrade | 'wrong';

/** A run's numbers. Times are milliseconds, null with no notes heard. */
export interface TimingSummary {
  notes: number;
  /** Notes heard within half a note of their time. */
  found: number;
  /** Of those, the ones with the right pitch. */
  right: number;
  /** The typical distance from the click, either side. */
  medianError: number | null;
  /** The average offset: below 0, ahead of the click. */
  meanOffset: number | null;
  /** How much the offsets vary (their standard deviation). */
  spread: number | null;
  /** How long after a note began the app knew its time and pitch. */
  medianLag: number | null;
  /** Notes heard that no planned note took (see matchNotes). */
  extras: number;
}

/** What the timer needs to know about how it hears. */
export interface TimerOptions {
  /** The onset detector's flux threshold for a strum, for the guitar's tone (see ONSET_THRESHOLD). */
  threshold: number;
  /** In-band level, dB, below which audio isn't judged. */
  gateDb: number;
  /** The pitch of A4, in Hz. */
  a4?: number;
}

/** A finished run, kept to compare tempos, and to copy out whole. */
export interface TimingRecord extends Tempo {
  summary: TimingSummary;
  /** Each note: where it was, how far off it was heard (ms), what pitch, and how long the app took (ms). */
  notes: { string: number; fret: number; midi: number; offset: number | null; heard: number | null; lag: number | null }[];
  extras: ExtraNote[];
}

/**
 * A note heard that no planned note took, to find out what it was: when (ms from the first
 * beat; below 0 in the count-in), the planned note nearest it (its index, or null outside the
 * walk) and how far from it (ms), how far from the nearest click (ms), and its pitch (MIDI).
 * A click picked up from the speakers would come at much the same time after every click; a
 * fretting finger landing, at the next note's pitch, some way before it.
 */
export interface ExtraNote {
  at: number;
  near: number | null;
  offset: number | null;
  fromClick: number;
  heard: number | null;
}

/** A run played to its end: what was planned, each note and what was heard for it, and the notes heard besides. */
export interface FinishedRun {
  plan: TimingPlan;
  results: NoteResult[];
  extras: HeardNote[];
}
