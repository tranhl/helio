/**
 * The Drills view: the spider walk or a scale box on its own, as long as the player likes. The
 * walk in the pattern, from the fret and in the note value picked; the scale's box in the
 * pattern, the key and the note value picked. Each exercise remembers its own picks, and picking
 * anything of one puts it on the stage. Each run is played at its rung of the tempo ladder, the
 * one Today climbs too (see ladder.svelte.ts), or with the ladder off at a tempo of the player's;
 * either way it counts on the grid, and is kept in the history (see history/).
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
import { COMMON_ORDERS, placesOf, plainest } from '../today/exercises.ts';
import type { DrillExercise, DrillKind, DrillPicks, ScalePicks, SpiderPicks } from './drills.types.ts';
import type { FinishedRun, TimingPlan } from '../today/timing.types.ts';
import type { Frame } from '../common/audio/listener.types.ts';
import type { FingerOrder, NoteValue, Rung, RunVerdict } from '../today/today.types.ts';

const PICKS_KEY = storageKey('drills:v1');
/** How long a preview stays on each note: the whole run in a few seconds, whatever the tempo. */
const PREVIEW_STEP_MS = 120;

/** The picks with the playing exercise's note value or tempo changed. */
const withPlaying = (picks: DrillPicks, changes: { notes?: NoteValue; bpm?: number }): DrillPicks =>
  picks.playing === 'spider' ? { ...picks, spider: { ...picks.spider, ...changes } } : { ...picks, scale: { ...picks.scale, ...changes } };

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

  /** The exercise on the stage, as picked. */
  get exercise(): DrillExercise {
    if (this.picks.playing === 'spider') {
      const { pattern, fret, notes } = this.picks.spider;
      return { kind: 'spider', pattern, fret, notes };
    }
    const { box, pattern, key, notes } = this.picks.scale;
    return { kind: 'scale', box, pattern, key, notes };
  }

  /** The exercise's rung of the tempo ladder. */
  get rung(): Rung {
    return ladder.rung(this.exercise);
  }

  /** The tempo the next run is played at: the rung's, or the player's for the exercise with the ladder off. */
  get bpm(): number {
    return this.picks.ladder ? this.rung.bpm : this.picks[this.picks.playing].bpm;
  }

  /** The run played next. */
  get run(): TimingPlan {
    const exercise = this.exercise;
    return planRun(placesOf(exercise), { bpm: this.bpm, perBeat: PER_BEAT[exercise.notes] });
  }

  /**
   * Picks the spider walk, in another pattern, from another fret or in another note value, or
   * as it was: on the stage, between runs. A pattern is kept as the plainest that plays its notes
   * (see plainest), which is what the editor's switches show.
   */
  pickSpider(changes: Partial<SpiderPicks> = {}) {
    const spider = { ...this.picks.spider, ...changes, ...(changes.pattern && { pattern: plainest(changes.pattern) }) };
    this.#set({ ...this.picks, playing: 'spider', spider });
  }

  /** Picks the scale, in another box, pattern, key or note value, or as it was: on the stage, between runs. */
  pickScale(changes: Partial<ScalePicks> = {}) {
    this.#set({ ...this.picks, playing: 'scale', scale: { ...this.picks.scale, ...changes } });
  }

  /** Picks a ladder's exercise (see ladderRows), or Today's: its picks take what it plays, and it goes on the stage. */
  pickExercise(exercise: DrillExercise) {
    if (exercise.kind === 'spider') this.pickSpider({ pattern: exercise.pattern, fret: exercise.fret, notes: exercise.notes });
    else this.pickScale({ box: exercise.box, pattern: exercise.pattern, key: exercise.key, notes: exercise.notes });
  }

  /** Sets the note value of the exercise on the stage, between runs. */
  setNotes(notes: NoteValue) {
    this.#set(withPlaying(this.picks, { notes }));
  }

  /** Shows or hides the pattern editor, which changes nothing the walk plays, and puts the spider walk on the stage, between runs. */
  showEditor(open: boolean) {
    this.picks.advanced = open;
    this.#save();
    this.pickSpider();
  }

  /** An order entered in the editor: played, and kept in its list unless it's a common one or there already. */
  keepOrder(order: FingerOrder) {
    if (this.runner.running) return;
    const { orders } = this.picks;
    if (!COMMON_ORDERS.includes(order) && !orders.includes(order)) this.picks.orders = [...orders, order];
    this.pickSpider({ pattern: { ...this.picks.spider.pattern, order } });
  }

  /** An order of the player's taken off the editor's list; played, it goes back to 1 2 3 4. */
  forgetOrder(order: FingerOrder) {
    if (this.runner.running) return;
    this.picks.orders = this.picks.orders.filter((o) => o !== order);
    const { pattern } = this.picks.spider;
    if (pattern.order === order) this.pickSpider({ pattern: { ...pattern, order: '1234' } });
    else this.#save();
  }

  /** Sets the tempo of the exercise on the stage, between runs: on the ladder, the rung's (its runs start over); off it, the player's. */
  setBpm(bpm: number) {
    if (this.runner.running) return;
    if (this.picks.ladder) ladder.set(this.exercise, bpm);
    this.#set(this.picks.ladder ? { ...this.picks } : withPlaying(this.picks, { bpm: clampBpm(bpm) }));
  }

  /** Turns the ladder on or off, between runs; turned off, the tempo stays where the rung had it. */
  useLadder(on: boolean) {
    this.#set({ ...withPlaying(this.picks, { bpm: this.bpm }), ladder: on });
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
   * Starts a preview of an exercise, the one on the stage unless another is given, or stops the
   * one under way: the exercise goes on the stage, and its neck steps through the run's notes, one
   * after the other, to show how it's played. Nothing sounds, nothing is listened for and nothing
   * is kept. A run, or another pick, ends it.
   */
  togglePreview(kind: DrillKind = this.picks.playing) {
    if (this.runner.running) return;
    if (kind !== this.picks.playing) {
      if (kind === 'spider') this.pickSpider();
      else this.pickScale();
    } else if (this.preview !== null) return this.#endPreview();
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

  /** New picks, between runs: any preview ends, and the last run's notes and verdict go. */
  #set(picks: DrillPicks) {
    if (this.runner.running) return;
    this.#endPreview();
    this.picks = picks;
    this.runner.clear();
    this.verdict = null;
    this.#save();
  }

  /**
   * A run played to the end: how it went (on the ladder, its next rung), saved to the history,
   * and an activity. A spider walk is Today's while Today's Drills block is under way, which the
   * walk can finish (a scale can't), so that's read first.
   */
  #ran(run: FinishedRun) {
    const { plan, results } = run;
    const exercise = this.exercise;
    this.verdict = this.picks.ladder ? ladder.step(exercise, results) : judgeRun(results);
    this.runs += 1;
    drillHistory.record(runRecord(run, { ...exercise, ladder: this.picks.ladder, today: exercise.kind === 'spider' && today.active === 'spider' }));
    practice.record('exercise', plan.length + COUNT_IN * plan.beat);
    if (exercise.kind === 'spider') today.walked();
  }

  #save() {
    writeJson(PICKS_KEY, keptPicks(this.picks));
  }
}

export const drills = new Drills();
