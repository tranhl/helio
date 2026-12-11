/**
 * The Drills view: the spider walk on its own, as long as the player
 * likes, in the pattern, from the fret and in the note value picked. Each run is played at its rung of the
 * tempo ladder, the one Today climbs too (see ladder.svelte.ts), or with the ladder off at a
 * tempo of the player's; either way it counts on the grid, and is kept in the history (see history/).
 */
import { keptPicks, sanitizePicks } from './drills.ts';
import { NoteRunner } from '../today/runner.svelte.ts';
import { ladder } from '../today/ladder.svelte.ts';
import { clampBpm, judgeRun, PER_BEAT } from '../today/plan.ts';
import { COUNT_IN, planRun } from '../today/timing.ts';
import { practice } from '../today/log/log.svelte.ts';
import { today } from '../today/today.svelte.ts';
import { drillHistory } from './history/history.svelte.ts';
import { runRecord } from './history/history.ts';
import { readJson, storageKey, writeJson } from '../common/storage.ts';
import { COMMON_ORDERS, plainest, spiderWalk } from '../today/exercises.ts';
import type { DrillExercise, DrillPicks } from './drills.types.ts';
import type { FinishedRun, TimingPlan } from '../today/timing.types.ts';
import type { Frame } from '../common/audio/listener.types.ts';
import type { FingerOrder, Rung, RunVerdict } from '../today/today.types.ts';

const PICKS_KEY = storageKey('drills:v1');
/** How long a preview stays on each note: the whole walk in a few seconds, whatever the tempo. */
const PREVIEW_STEP_MS = 120;

class Drills {
  picks = $state<DrillPicks>(sanitizePicks(readJson(PICKS_KEY)));
  /** How the last run went. */
  verdict = $state.raw<RunVerdict | null>(null);
  /** Runs played to the end on this visit. */
  runs = $state(0);
  runner = new NoteRunner((run) => this.#ran(run));
  /** The note a preview is on (see togglePreview), or null with none under way. */
  preview = $state<number | null>(null);
  #previewTimer = 0;

  get exercise(): DrillExercise {
    const { pattern, fret, notes } = this.picks;
    return { kind: 'spider', pattern, fret, notes };
  }

  /** The exercise's rung of the tempo ladder. */
  get rung(): Rung {
    return ladder.rung(this.exercise);
  }

  /** The tempo the next run is played at: the rung's, or the player's with the ladder off. */
  get bpm(): number {
    return this.picks.ladder ? this.rung.bpm : this.picks.bpm;
  }

  /** The run played next. */
  get run(): TimingPlan {
    return planRun(spiderWalk(this.picks.fret, this.picks.pattern), { bpm: this.bpm, perBeat: PER_BEAT[this.picks.notes] });
  }

  /**
   * Picks another pattern, fret or note value, between runs; the last run's notes and verdict go.
   * A pattern is kept as the plainest that plays its notes (see plainest), which is what the
   * editor's switches show.
   */
  set(picks: Partial<DrillPicks>) {
    if (this.runner.running) return;
    this.#endPreview();
    this.picks = { ...this.picks, ...picks, ...(picks.pattern && { pattern: plainest(picks.pattern) }) };
    this.runner.clear();
    this.verdict = null;
    this.#save();
  }

  /** Shows or hides the pattern editor, which changes nothing played. */
  showEditor(open: boolean) {
    this.picks.advanced = open;
    this.#save();
  }

  /** An order entered in the editor: played, and kept in its list unless it's a common one or there already. */
  keepOrder(order: FingerOrder) {
    const { orders, pattern } = this.picks;
    this.set({ pattern: { ...pattern, order }, orders: COMMON_ORDERS.includes(order) || orders.includes(order) ? orders : [...orders, order] });
  }

  /** An order of the player's taken off the editor's list; played, it goes back to 1 2 3 4. */
  forgetOrder(order: FingerOrder) {
    if (this.runner.running) return;
    const orders = this.picks.orders.filter((o) => o !== order);
    if (this.picks.pattern.order === order) this.set({ orders, pattern: { ...this.picks.pattern, order: '1234' } });
    else {
      this.picks.orders = orders;
      this.#save();
    }
  }

  /** Sets the tempo, between runs: on the ladder, the rung's (its clean runs start over); off it, the player's. */
  setBpm(bpm: number) {
    if (this.runner.running) return;
    if (this.picks.ladder) ladder.set(this.exercise, bpm);
    this.set(this.picks.ladder ? {} : { bpm: clampBpm(bpm) });
  }

  /** Turns the ladder on or off, between runs; turned off, the tempo stays where the rung had it. */
  useLadder(on: boolean) {
    this.set({ ladder: on, bpm: this.bpm });
  }

  /** Space: starts or stops a run. */
  toggle() {
    this.#endPreview();
    if (this.runner.running) this.runner.stop('Stopped.');
    else this.runner.start(this.run);
  }

  stop(message = '') {
    this.#endPreview();
    this.runner.stop(message);
  }

  /**
   * Starts a preview, or stops the one under way: the neck steps through the run's notes, one
   * after the other, to show how the pattern is played. Nothing sounds, nothing is listened for
   * and nothing is kept. A run, or another pick, ends it.
   */
  togglePreview() {
    if (this.preview !== null) return this.#endPreview();
    if (this.runner.running) return;
    const last = this.run.notes.length - 1;
    this.preview = 0;
    this.#previewTimer = window.setInterval(() => {
      if (this.preview === null || this.preview >= last) this.#endPreview();
      else this.preview += 1;
    }, PREVIEW_STEP_MS);
  }

  #endPreview() {
    clearInterval(this.#previewTimer);
    this.preview = null;
  }

  frame(frame: Frame) {
    this.runner.frame(frame);
  }

  /**
   * A run played to the end: how it went (on the ladder, its next rung), saved to the history,
   * and an activity. It's Today's while Today's Drills block is under way, which the activity can
   * finish, so that's read first.
   */
  #ran(run: FinishedRun) {
    const { plan, results } = run;
    this.verdict = this.picks.ladder ? ladder.step(this.exercise, results) : judgeRun(results);
    this.runs += 1;
    drillHistory.record(runRecord(run, { ...this.exercise, ladder: this.picks.ladder, today: today.active === 'spider' }));
    practice.record('exercise', plan.length + COUNT_IN * plan.beat);
  }

  #save() {
    writeJson(PICKS_KEY, keptPicks(this.picks));
  }
}

export const drills = new Drills();
