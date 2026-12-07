/**
 * The Today view (dev only; see env.ts): the day's plan, block by block. The spider walk and
 * the scale are played here, a run at a time, at their rung of the tempo ladder; the other
 * blocks are played in their own view, and each is done once its goal is met there, from
 * Today or not: the strings tuned, a Chords run or a Rhythm run played, the lesson's time up.
 * The day, and the ladder, are kept in this browser.
 */
import { BOX_NUMBERS } from '../learn/scale/scale.ts';
import { boxDrill, CLEAN_RUNS } from '../learn/scale/box/box-drill.svelte.ts';
import { climb, finished, goodNotes, isClean, ladderKey, nextLesson, PER_BEAT, planOf, rungOf, sanitizeLadder, sanitizeRecord } from './plan.ts';
import { COUNT_IN, NoteRunner } from './runner.svelte.ts';
import { dayKey } from './log/log.ts';
import { LESSON_IDS, LESSONS } from '../learn/lessons.ts';
import { placesOf } from './exercises.ts';
import { planRun } from './timing.ts';
import { practice } from './log/log.svelte.ts';
import { progress } from '../learn/learn.svelte.ts';
import { storageKey } from '../common/storage.ts';
import type { Activity } from './log/log.types.ts';
import type { Block, DayPlan, DayRecord, ExerciseKind, Ladder, Learned, Length, Rung, RunVerdict, TimedExercise } from './today.types.ts';
import type { FinishedRun, TimingPlan } from './timing.types.ts';
import type { Frame } from '../common/audio/listener.types.ts';

const DAY_KEY = storageKey('today:v1');
const LADDER_KEY = storageKey('ladder:v1');

/** The block each thing finished elsewhere does. */
const DOES: Partial<Record<Activity, ExerciseKind>> = { chords: 'chords', rhythm: 'rhythm', lesson: 'lesson' };

function read(key: string): unknown {
  try {
    return JSON.parse(localStorage.getItem(key) ?? 'null');
  } catch {
    return null;
  }
}

function write(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Storage full or unavailable: this visit keeps it.
  }
}

export const isTimed = (block: Block | null): block is Block & TimedExercise => block?.kind === 'spider' || block?.kind === 'scale';

class Today {
  record = $state<DayRecord>(sanitizeRecord(read(DAY_KEY), dayKey(new Date())));
  ladder = $state.raw<Ladder>(sanitizeLadder(read(LADDER_KEY)));
  /** The block under way, or null. */
  active = $state<ExerciseKind | null>(null);
  /** Seconds since the block under way was started. */
  elapsed = $state(0);
  /** How the last run of the exercise under way went. */
  verdict = $state.raw<RunVerdict | null>(null);
  runner = new NoteRunner((run) => this.#ran(run));

  /** The block being played in its own view, from Today, until Today is back on show (see TodayBanner). */
  away = $state<ExerciseKind | null>(null);

  #since = 0; // when (Date.now()) the block under way was started

  constructor() {
    practice.listen((activity) => {
      const kind = DOES[activity];
      if (kind) this.#did(kind);
    });
  }

  /** What the plan is built from: the boxes with enough clean runs, and the next lesson. */
  get learned(): Learned {
    return {
      boxes: BOX_NUMBERS.filter((box) => boxDrill.cleanRuns(box) >= CLEAN_RUNS),
      lesson: nextLesson(
        LESSON_IDS.map((id) => ({ id, path: LESSONS[id].path })),
        progress.done,
      ),
    };
  }

  get plan(): DayPlan {
    return planOf(this.record, this.learned);
  }

  get block(): Block | null {
    return this.plan.blocks.find((b) => b.kind === this.active) ?? null;
  }

  /** The rung of an exercise's tempo ladder. */
  rung(exercise: TimedExercise): Rung {
    return rungOf(this.ladder, ladderKey(exercise));
  }

  /** The run the exercise under way plays next: at its rung's tempo, in eighths. */
  get run(): TimingPlan | null {
    const block = this.block;
    return isTimed(block) ? planRun(placesOf(block), { bpm: this.rung(block).bpm, perBeat: PER_BEAT }) : null;
  }

  /** On showing Today: the player is back from any block played elsewhere, and a new day starts a new plan. */
  refresh() {
    this.away = null;
    this.#rollOver();
  }

  /** Past midnight, the day kept becomes today's, its blocks all to do. */
  #rollOver() {
    const day = dayKey(new Date());
    if (this.record.day === day) return;
    this.runner.stop();
    this.active = null;
    this.record = sanitizeRecord(this.record, day);
    this.#save();
  }

  setLength(length: Length) {
    this.record.length = length;
    this.#save();
  }

  /** Starts a block, or carries on with it. A block not played here is played in its own view (see TodayView). */
  start(kind: ExerciseKind) {
    if (kind !== 'spider' && kind !== 'scale') this.away = kind;
    if (this.active === kind) return;
    this.runner.stop();
    this.runner.clear();
    this.active = kind;
    this.elapsed = 0;
    this.verdict = null;
    this.#since = Date.now();
  }

  /** Marks a block done or skipped; or, back to do. The day's plan finished counts once. */
  mark(kind: ExerciseKind, status: 'done' | 'skipped' | 'todo') {
    if (this.active === kind) {
      this.runner.stop();
      this.active = null;
    }
    this.record.status[kind] = status;
    if (!this.record.counted && finished(this.plan)) {
      this.record.counted = true;
      practice.record('plan');
    }
    this.#save();
  }

  /** Space: starts or stops a run of the exercise under way. */
  toggle() {
    if (this.runner.running) this.runner.stop('Stopped.');
    else if (this.run) this.runner.start(this.run);
  }

  stop(message = '') {
    this.runner.stop(message);
  }

  frame(frame: Frame) {
    this.runner.frame(frame);
  }

  /** All six strings heard in tune (see TodayBanner). */
  tuned() {
    this.#did('tune');
  }

  /** The clock for the block under way; a lesson is done once its time is up. */
  tick() {
    const block = this.block;
    if (!block) return;
    this.elapsed = (Date.now() - this.#since) / 1000;
    if (block.kind === 'lesson' && this.#timeUp(block)) this.mark('lesson', 'done');
  }

  #timeUp(block: Block) {
    return this.elapsed >= block.minutes * 60;
  }

  /** A block's goal met: done, if it's still to do. */
  #did(kind: ExerciseKind) {
    this.#rollOver();
    if (this.plan.blocks.some((b) => b.kind === kind && b.status === 'todo')) this.mark(kind, 'done');
  }

  /** A run of the exercise under way, played to the end: the ladder's next rung, and once the time is up, the block done. */
  #ran({ plan, results }: FinishedRun) {
    const block = this.block;
    if (!isTimed(block)) return;
    const from = this.rung(block);
    const clean = isClean(results);
    const to = climb(from, clean);
    this.ladder = { ...this.ladder, [ladderKey(block)]: to };
    write(LADDER_KEY, this.ladder);
    this.verdict = { notes: results.length, good: goodNotes(results), clean, from, to };
    practice.record('exercise', plan.length + COUNT_IN * plan.beat);
    if (this.#timeUp(block)) this.mark(block.kind, 'done');
  }

  #save() {
    write(DAY_KEY, $state.snapshot(this.record));
  }
}

export const today = new Today();
