/**
 * The Today view: the day's plan, block by block. The scale is played
 * here, a run at a time, at its rung of the tempo ladder; the other blocks are played in their
 * own view, and each is done once its goal is met there: the strings tuned, a Chords run or a
 * Rhythm run played, the lesson's time up, or the Drills block's time up as a run ends there.
 * Once the block under way is done, the plan moves on to the next by itself, a few seconds
 * later. The day is kept in this browser, and so is the tempo ladder (see ladder.svelte.ts).
 */
import { BOX_NUMBERS } from '../learn/scale/scale.ts';
import { boxDrill, CLEAN_RUNS } from '../learn/scale/box/box-drill.svelte.ts';
import { finished, nextLesson, PER_BEAT, planOf, sanitizeRecord, TODAY_NOTES } from './plan.ts';
import { NoteRunner } from './runner.svelte.ts';
import { dayKey } from './log/log.ts';
import { LESSON_IDS, LESSONS } from '../learn/lessons.ts';
import { ladder } from './ladder.svelte.ts';
import { scaleRun } from './exercises.ts';
import { COUNT_IN, planRun } from './timing.ts';
import { countdownAt } from '../common/countdown.ts';
import { confetti } from '../common/confetti.ts';
import { practice } from './log/log.svelte.ts';
import { progress } from '../learn/learn.svelte.ts';
import { readJson, storageKey, writeJson } from '../common/storage.ts';
import type { Activity } from './log/log.types.ts';
import type { Block, DayPlan, DayRecord, ExerciseKind, Learned, Length, RunVerdict, UpNext } from './today.types.ts';
import type { FinishedRun, TimingPlan } from './timing.types.ts';
import type { Frame } from '../common/audio/listener.types.ts';

const DAY_KEY = storageKey('today:v1');
/** Seconds from the block under way being done to the plan moving on. */
export const MOVE_ON = 5;
const BURST = 90; // pieces of confetti for a block done
const BIG_BURST = 220; // and for the day's plan done

/** The block each thing finished elsewhere does. */
const DOES: Partial<Record<Activity, ExerciseKind>> = { chords: 'chords', rhythm: 'rhythm', lesson: 'lesson' };

/** The one block played in Today itself: the scale. */
export const playedHere = (block: Block | null): block is Extract<Block, { kind: 'scale' }> => block?.kind === 'scale';

class Today {
  record = $state<DayRecord>(sanitizeRecord(readJson(DAY_KEY), dayKey(new Date())));
  /** The block under way, or null. */
  active = $state<ExerciseKind | null>(null);
  /** Seconds since the block under way was started. */
  elapsed = $state(0);
  /** How the last run of the exercise under way went. */
  verdict = $state.raw<RunVerdict | null>(null);
  runner = new NoteRunner((run) => this.#ran(run));

  /** The block being played in its own view, from Today, until Today is back on show (see TodayBanner). */
  away = $state<ExerciseKind | null>(null);
  /** The block under way just done, while the plan waits to move on to the next (see #moveOn). */
  upNext = $state<UpNext | null>(null);
  /** Opens the next block (in its own view, for those not played here), or Today with the plan done: set by App. */
  onMoveOn: (block: Block | null) => void = () => {};

  #since = 0; // when (Date.now()) the block under way was started
  #moveAt = 0; // when (Date.now()) the plan moves on

  constructor() {
    practice.listen((activity) => {
      const kind = DOES[activity];
      if (kind) this.#did(kind);
      // A run played to the end in Drills, with the Drills block under way: done once its time is up.
      const block = this.block;
      if (activity === 'exercise' && block?.kind === 'spider' && this.#timeUp(block)) this.#did('spider');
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

  /** The block the plan moves on to: the next still to do after the one just done, coming back round to any passed over; null with the plan done. */
  get upcoming(): Block | null {
    const blocks = this.plan.blocks;
    const from = blocks.findIndex((b) => b.kind === this.upNext?.from) + 1;
    return [...blocks.slice(from), ...blocks.slice(0, from)].find((b) => b.status === 'todo') ?? null;
  }

  /** The run the scale under way plays next: at its rung's tempo, in eighths. */
  get run(): TimingPlan | null {
    const block = this.block;
    return playedHere(block) ? planRun(scaleRun(block.box, block.pattern), { bpm: ladder.rung(block).bpm, perBeat: PER_BEAT[TODAY_NOTES] }) : null;
  }

  /** On showing Today: the player is back from any block played elsewhere, and a new day starts a new plan. */
  refresh() {
    this.away = null;
    this.upNext = null;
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
    if (kind !== 'scale') this.away = kind;
    if (this.active === kind) return;
    this.runner.stop();
    this.runner.clear();
    this.active = kind;
    this.elapsed = 0;
    this.verdict = null;
    this.#since = Date.now();
  }

  /**
   * Marks a block done or skipped; or, back to do. A block done sets off confetti, more for the
   * day's plan finished, which counts once; the block under way finished moves the plan on.
   */
  mark(kind: ExerciseKind, status: 'done' | 'skipped' | 'todo') {
    const finishing = this.active === kind && status !== 'todo';
    const done = status === 'done' && this.record.status[kind] !== 'done';
    if (this.active === kind) {
      this.runner.stop();
      this.active = null;
    }
    this.record.status[kind] = status;
    const planDone = !this.record.counted && finished(this.plan);
    if (planDone) {
      this.record.counted = true;
      practice.record('plan');
    }
    if (done) confetti(planDone ? BIG_BURST : BURST);
    this.#save();
    if (finishing) this.#moveOn(kind);
  }

  /** In MOVE_ON seconds, on to the next block; with none left, back to Today from the view the last was played in. */
  #moveOn(from: ExerciseKind) {
    if (finished(this.plan) && !this.away) return;
    this.#moveAt = Date.now() + MOVE_ON * 1000;
    this.upNext = { from, countdown: { count: MOVE_ON, left: 1 } };
  }

  /** Moves on now, without waiting. */
  moveOn() {
    if (!this.upNext) return;
    const to = this.upcoming;
    this.upNext = null;
    this.onMoveOn(to);
  }

  /** Stays where the block was just done: the plan doesn't move on. */
  stay() {
    this.upNext = null;
  }

  /** Space: starts or stops a run of the exercise under way. */
  toggle() {
    if (this.runner.running) this.runner.stop('Stopped.');
    else if (this.run) this.runner.start(this.run);
  }

  /** Stops a run under way, and the plan moving on: the player has gone elsewhere. */
  stop(message = '') {
    this.runner.stop(message);
    this.upNext = null;
  }

  frame(frame: Frame) {
    this.runner.frame(frame);
  }

  /** All six strings heard in tune (see TodayBanner). */
  tuned() {
    this.#did('tune');
  }

  /** The clock for the block under way (a lesson is done once its time is up), and for moving on. */
  tick() {
    if (this.upNext) {
      const at = (Date.now() - this.#moveAt) / 1000;
      const countdown = countdownAt(at, 1, MOVE_ON);
      if (at >= 0) this.moveOn();
      else if (countdown) this.upNext = { ...this.upNext, countdown };
    }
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
    if (!playedHere(block)) return;
    this.verdict = ladder.step(block, results);
    practice.record('exercise', plan.length + COUNT_IN * plan.beat);
    if (this.#timeUp(block)) this.mark(block.kind, 'done');
  }

  #save() {
    writeJson(DAY_KEY, $state.snapshot(this.record));
  }
}

export const today = new Today();
