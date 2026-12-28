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

/** A note that has begun, its pitch not yet read: when (seconds from the first beat), and whether its start was placed or only put roughly. */
export interface BegunNote {
  at: number;
  placed: boolean;
}

/**
 * A note the app heard: when it began (seconds from the first beat), its pitch (MIDI, or
 * null if none was clear), how loud it began (the RMS of its first 30 ms, or of 60 ms where
 * its start was only put roughly; 0 if those were gone by the time it was read), and how long
 * after it began the app knew all three.
 */
export interface HeardNote {
  at: number;
  midi: number | null;
  level: number;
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

/** A run played to its end: when it was started, what was planned, each note and what was heard for it, and the notes heard besides. */
export interface FinishedRun {
  /** ms since epoch */
  started: number;
  plan: TimingPlan;
  results: NoteResult[];
  extras: HeardNote[];
}
