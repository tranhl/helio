/** Today's types: the day's plan, its exercises, and the tempo ladder (see plan.ts and exercises.ts). */
import type { Countdown } from '../common/countdown.types.ts';
import type { BoxNumber } from '../learn/scale/scale.types.ts';
import type { DayKey } from './log/log.types.ts';
import type { LessonId, PathId } from '../learn/learn.types.ts';

/** A spider walk's finger order on each string, index (1) to pinky (4). */
export type SpiderPattern = '1234' | '1324' | '1423';

/**
 * How a scale box is played: straight up and back down; in groups of three or four notes, each
 * group a note higher (then lower); or in thirds, each note and the one after next.
 */
export type ScalePattern = 'straight' | 'threes' | 'fours' | 'thirds';

/** How many notes to each click: one (quarters), two (eighths) or four (sixteenths). */
export type NoteValue = 'quarters' | 'eighths' | 'sixteenths';

/** How long the day's practice is, in minutes. */
export type Length = 10 | 20 | 30;

/**
 * An exercise of the day's plan. The scale is played in Today, timed note by note against a
 * click; the rest are played in their own view, or lesson (the spider walk in Drills).
 */
export type Exercise =
  | { kind: 'tune' }
  | { kind: 'spider'; pattern: SpiderPattern; fret: number; notes: NoteValue }
  | { kind: 'scale'; box: BoxNumber; pattern: ScalePattern }
  | { kind: 'chords' }
  | { kind: 'rhythm' }
  | { kind: 'lesson'; lesson: LessonId };

export type ExerciseKind = Exercise['kind'];

/** The block under way just done or skipped, and the countdown to the plan moving on (see Today.moveOn). */
export interface UpNext {
  from: ExerciseKind;
  countdown: Countdown;
}

/** The exercises played in Today, against a click. */
export type TimedExercise = Extract<Exercise, { kind: 'spider' | 'scale' }>;

export type BlockStatus = 'todo' | 'done' | 'skipped';

/** A block of the day's plan: an exercise, the minutes it's given, and how it went. */
export type Block = Exercise & { minutes: number; status: BlockStatus };

/** The day's plan: a block of each kind, at most. */
export interface DayPlan {
  day: DayKey;
  length: Length;
  blocks: Block[];
}

/** What the plan is built from: the scale boxes learned, and the lesson to do next. */
export interface Learned {
  boxes: BoxNumber[];
  lesson: LessonId | null;
}

/** A lesson, and its path, in the order the paths go. */
export interface LessonInOrder {
  id: LessonId;
  path: PathId;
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

/** A rung of an exercise's tempo ladder: its tempo, and the clean runs played at it in a row. */
export interface Rung {
  bpm: number;
  clean: number;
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
