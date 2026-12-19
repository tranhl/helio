/** Today's types: the day's plan, its exercises, and the tempo ladder (see plan.ts and exercises.ts). */
import type { Countdown } from '../common/countdown.types.ts';
import type { BoxNumber, Key, Place } from '../learn/scale/scale.types.ts';
import type { DayKey } from './log/log.types.ts';
import type { NoteGrade } from './timing.types.ts';

/** A finger: 1 the index to 4 the pinky. */
export type Finger = 1 | 2 | 3 | 4;

/** The fingers in the order played, written as a word: 1 3 2 4 is '1324'. Each finger once. */
export type FingerOrder =
  | '1234' | '1243' | '1324' | '1342' | '1423' | '1432'
  | '2134' | '2143' | '2314' | '2341' | '2413' | '2431'
  | '3124' | '3142' | '3214' | '3241' | '3412' | '3421'
  | '4123' | '4132' | '4213' | '4231' | '4312' | '4321';

/** A string of a spider walk's group of four, counted up from the group's lowest: 0 to 3. */
export type StringUp = 0 | 1 | 2 | 3;

/** The string each finger plays in a group of four, index first, counted up from the group's lowest (always 0): on one string, 0 0 0 0. */
export type SpiderShape = readonly [StringUp, StringUp, StringUp, StringUp];

/**
 * How a spider walk is played: the fingers' order, the string each plays, what changes on the
 * way back up, and whether the hand stays where it starts. Each finger keeps its fret in the
 * hand: the index on the hand's fret, the pinky 3 up.
 */
export interface SpiderPattern {
  order: FingerOrder;
  strings: SpiderShape;
  /** Back up, each group of four is played backwards: the same notes, the last first. */
  reverse: boolean;
  /** Back up, the shape is mirrored: each note keeps its string and the fingers run backwards. */
  mirror: boolean;
  /**
   * Up the neck: each time across the strings, down or back, the hand is a fret higher than the
   * time before, till it has gone across with the pinky on the 12th (see spiderWalk). Off, the
   * walk is in place, as every pattern was before: down and back on the frets it starts on.
   */
  upTheNeck: boolean;
}

/**
 * Which way a pass of a run goes (see RunPass): a spider walk's time across the strings, down from
 * the low E to the high e or back up to it; a scale's half, up the scale or down it.
 */
export type Way = 'down' | 'back' | 'up';

/** A note of a run as its stage reads it (see StageRun): where it's played, and where it falls in the run. */
export interface RunNote extends Place {
  /** Its place in the run, from 0: its planned note's and its result's. */
  i: number;
  /** Its group's place in the run, from 0 (see StageRun.groups). */
  group: number;
  /** Its pass's place in the run, from 0 (see StageRun.passes). */
  pass: number;
}

/** A note of a spider walk (see spiderRun): also the finger that plays it, and when in its group of four. */
export interface WalkNote extends RunNote {
  finger: Finger;
  /** When it's played in its group of four, 1 to 4: what its square on the neck says. */
  order: number;
}

/**
 * A group of a run's notes, the hand's notes from one place (a spider walk's four, a scale's as
 * its pattern groups them, see scaleGroups): its place in the run, from 0, and its notes in the
 * order played.
 */
export interface RunGroup<N extends RunNote = RunNote> {
  i: number;
  notes: N[];
}

/**
 * A stretch of a run its stage names: a spider walk's time across the strings, or a scale's way
 * up or way down (see Way). Its place in the run, from 0; its way; the frets the hand covers,
 * lowest to highest (a walk's index finger's to its pinky's, 3 above; a scale's box's); and its
 * groups, in the order played. In place every time across of a walk is on the same frets; up the
 * neck, each is a fret higher than the one before. A scale's two are on its box's frets.
 */
export interface RunPass<N extends RunNote = RunNote> {
  i: number;
  /** Its time through's place in the run, from 0 (see StageRun.repeats). */
  repeat: number;
  way: Way;
  from: number;
  to: number;
  groups: RunGroup<N>[];
}

/**
 * A time through a run that Drills plays several times without a stop (see repeatRun): its place
 * in the run, from 0; its passes and its notes, in the order played; and `lead`, how many notes
 * its join leaves out at its start, so that its first note is played where note `lead` of the
 * first time through is. The first time through leaves none out.
 */
export interface RunRepeat<N extends RunNote = RunNote> {
  i: number;
  lead: number;
  passes: RunPass<N>[];
  notes: N[];
}

/**
 * A run as the Drills stage reads it, the spider walk's (see spiderRun) or a scale's (see
 * scaleHalves): each time through, each pass, each group and each note, in the order played. A
 * pass, a group and a note are in it once each, in what holds it and in the run's lists alike.
 * An exercise is one time through; Drills plays it as many as are picked (see repeatRun).
 */
export interface StageRun<N extends RunNote = RunNote> {
  repeats: RunRepeat<N>[];
  passes: RunPass<N>[];
  groups: RunGroup<N>[];
  notes: N[];
}

/**
 * How a scale box is played: straight up and back down; in groups of three or four notes, each
 * group a note higher (then lower); or in thirds, each note and the one after next.
 */
export type ScalePattern = 'straight' | 'threes' | 'fours' | 'thirds';

/**
 * How many notes to each click: one (quarters), two (eighths), three (triplets) or four
 * (sixteenths). Triplets are for a scale in threes alone (see noteValuesFor).
 */
export type NoteValue = 'quarters' | 'eighths' | 'triplets' | 'sixteenths';

/** What a note value is picked for: the spider walk, or a scale in a pattern. */
export type PlayedKind = { kind: 'spider' } | { kind: 'scale'; pattern: ScalePattern };

/** How long the day's practice is, in minutes. */
export type Length = 10 | 20 | 30;

/**
 * An exercise of the day's plan. The scale is played in Today, timed note by note against a
 * click; the rest are played in their own view (the spider walk in Drills). Drills plays the
 * spider walk and the scale too, from any fret or in any key, in any note value.
 */
export type Exercise =
  | { kind: 'tune' }
  | { kind: 'spider'; pattern: SpiderPattern; fret: number; notes: NoteValue }
  | { kind: 'scale'; box: BoxNumber; pattern: ScalePattern; key: Key; notes: NoteValue }
  | { kind: 'chords' }
  | { kind: 'rhythm' };

export type ExerciseKind = Exercise['kind'];

/** The block under way just done or skipped, and the countdown to the plan moving on (see Today.moveOn). */
export interface UpNext {
  from: ExerciseKind;
  countdown: Countdown;
}

/** The exercises played in Today, against a click. */
export type TimedExercise = Extract<Exercise, { kind: 'spider' | 'scale' }>;

/**
 * A note of a timed exercise as the walk's neck shows it (see neckNotes): the group it's played
 * in, the hand's notes from one place, counted up from 0; what its square says; and the square's
 * title after its string and fret ("finger 3, played 2 of 4", "number 5 in the scale, ring finger").
 */
export interface NeckNote {
  group: number;
  label: string;
  title: string;
}

/** Some of a run's notes, by their places in it: from `from`, up to and not with `to`. */
export interface NoteSpan {
  from: number;
  to: number;
}

/** How the notes a run played at one place on the neck went, as the walk's neck counts them once it's over (see tallyPlaces). */
export interface PlaceTally {
  /** How many notes the run played there. */
  played: number;
  /** How many of them weren't right and in time. */
  off: number;
  /** The worst grade of those that weren't, or of them all where every one was. */
  worst: NoteGrade;
}

export type BlockStatus = 'todo' | 'done' | 'skipped';

/** A block of the day's plan: an exercise, the minutes it's given, and how it went. */
export type Block = Exercise & { minutes: number; status: BlockStatus };

/** The day's plan: a block of each kind, at most. */
export interface DayPlan {
  day: DayKey;
  length: Length;
  blocks: Block[];
}

/** What the plan is built from: the scale boxes learned. */
export interface Learned {
  boxes: BoxNumber[];
}

/**
 * The day as kept: its length, how each block went, and whether finishing it has been counted.
 * The blocks themselves are built afresh from the day and what's learned (see buildPlan).
 */
export interface DayRecord {
  day: DayKey;
  length: Length;
  status: Partial<Record<ExerciseKind, BlockStatus>>;
  counted: boolean;
}

/**
 * A rung of an exercise's tempo ladder: its tempo, and the runs just played at it in a row that
 * were clean, or that weren't. A run of one kind ends the other's count, so one of the two is 0.
 */
export interface Rung {
  bpm: number;
  clean: number;
  messy: number;
}

/** Each exercise's rung, by key (see ladderKey). */
export type Ladder = Record<string, Rung>;

/** The tempo ladder's step after a run: the rung it was played on, and the next. */
export interface LadderStep {
  from: Rung;
  to: Rung;
}

/** How a run of an exercise went, and the ladder's step after it. */
export interface RunVerdict {
  notes: number;
  /** Notes played right and in time (within 60 ms). */
  good: number;
  clean: boolean;
  /** Null for a run played off the ladder, at a tempo set (see Drills). */
  step: LadderStep | null;
}
