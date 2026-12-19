/**
 * The Drills view: the spider walk or a scale box on its own, as long as the player likes. The
 * walk in the pattern, from the fret and in the note value picked; the scale's box in the
 * pattern, the key and the note value picked. Each exercise remembers its own picks, and picking
 * anything of one puts it on the stage. Each run is played at its rung of the tempo ladder, the
 * one Today climbs too (see ladder.svelte.ts), or with the ladder off at a tempo of the player's;
 * either way it counts on the grid, and is kept in the history (see history/). A run plays the
 * exercise as many times through as picked, with no stop (see repeats.ts).
 */
import { keptPicks, playable, sanitizePicks } from './drills.ts';
import { NoteRunner } from '../today/runner.svelte.ts';
import { ladder } from '../today/ladder.svelte.ts';
import { clampBpm, judgeRun, notesFor, noteValuesFor, PER_BEAT } from '../today/plan.ts';
import { COUNT_IN, planRun } from '../today/timing.ts';
import { practice } from '../today/log/log.svelte.ts';
import { today } from '../today/today.svelte.ts';
import { drillHistory } from './history/history.svelte.ts';
import { runRecord } from './history/history.ts';
import { readJson, storageKey, writeJson } from '../common/storage.ts';
import { eachFrame } from '../common/audio/sync.ts';
import { COMMON_ORDERS } from '../today/exercises.ts';
import { MAX_REPEATS, MIN_REPEATS, readRepeats, repeatRun, timesThrough } from './repeats.ts';
import type { DrillExercise, DrillPicks, ScalePicks, SpiderPicks } from './drills.types.ts';
import type { Staged } from './repeats.types.ts';
import type { DrillRecord } from './history/history.types.ts';
import type { FinishedRun, TimingPlan } from '../today/timing.types.ts';
import type { Frame } from '../common/audio/listener.types.ts';
import type { FingerOrder, NoteValue, Rung, RunVerdict } from '../today/today.types.ts';

const PICKS_KEY = storageKey('drills:v1');
/** How long a preview stays on each note: the whole run in a few seconds, whatever the tempo. */
export const PREVIEW_STEP_MS = 120;

/** An exercise's picks with no times through kept: once. */
const once = <T extends SpiderPicks | ScalePicks>({ repeats: _repeats, ...picks }: T) => picks;

/** The picks with the playing exercise's note value or tempo changed. */
const withPlaying = (picks: DrillPicks, changes: { notes?: NoteValue; bpm?: number }): DrillPicks =>
  picks.playing === 'spider' ? { ...picks, spider: { ...picks.spider, ...changes } } : { ...picks, scale: { ...picks.scale, ...changes } };

class Drills {
  picks = $state<DrillPicks>(sanitizePicks(readJson(PICKS_KEY)));
  /** How the last run went. */
  verdict = $state.raw<RunVerdict | null>(null);
  /** The last run played to the end, as saved, which This run draws; null once the picks change or another run starts. */
  last = $state.raw<DrillRecord | null>(null);
  /** Runs played to the end on this visit. */
  runs = $state(0);
  runner = new NoteRunner((run) => this.#ran(run));
  /** The note a preview is on (see togglePreview), or null with none under way. */
  preview = $state<number | null>(null);
  /** Where a preview is, in notes, as a run's place is (see NoteRunner.place): a note's place as it comes up, moving on evenly to the next's; 0 with none under way. */
  previewPlace = $state(0);
  #stopPreview: (() => void) | null = null;
  /**
   * The note at the line of the stage's tab strip with no run or preview under way: where the
   * player brought it, moving the strip by hand or by its map (see look), or where a preview left
   * it; null till then, and again once a run starts or the picks change.
   */
  looking = $state<number | null>(null);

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

  /** Times through the exercise on the stage, as picked: once unless more are. */
  get repeats(): number {
    return timesThrough(this.picks[this.picks.playing]);
  }

  /** The exercise on the stage as the next run plays it, as many times through as picked, and as its stage reads it (see repeatRun). */
  staged: Staged = $derived(repeatRun(this.exercise, this.repeats));

  /** The run played next. */
  run: TimingPlan = $derived(planRun(this.staged.run.notes.map(({ string, fret }) => ({ string, fret })), { bpm: this.bpm, perBeat: PER_BEAT[this.exercise.notes] }));

  /**
   * Picks the spider walk, in another pattern, from another fret or in another note value, or
   * as it was: on the stage, between runs. It's kept as Drills plays it (see playable): the
   * pattern the plainest that plays its notes, which is what the switches show; up the neck,
   * from the 9th fret it starts on the 8th.
   */
  pickSpider(changes: Partial<SpiderPicks> = {}) {
    this.#set({ ...this.picks, playing: 'spider', spider: playable({ ...this.picks.spider, ...changes }) });
  }

  /**
   * Picks the scale, in another box, pattern, key or note value, or as it was: on the stage,
   * between runs. In a pattern its note value isn't played in (triplets, out of threes), it goes
   * back to eighths (see notesFor).
   */
  pickScale(changes: Partial<ScalePicks> = {}) {
    const scale = { ...this.picks.scale, ...changes };
    this.#set({ ...this.picks, playing: 'scale', scale: { ...scale, notes: notesFor({ kind: 'scale', pattern: scale.pattern }, scale.notes) } });
  }

  /** Picks a ladder's exercise (see ladderRows), or Today's: its picks take what it plays, and it goes on the stage. */
  pickExercise(exercise: DrillExercise) {
    if (exercise.kind === 'spider') this.pickSpider({ pattern: exercise.pattern, fret: exercise.fret, notes: exercise.notes });
    else this.pickScale({ box: exercise.box, pattern: exercise.pattern, key: exercise.key, notes: exercise.notes });
  }

  /** Sets how many times through the exercise on the stage is played, MIN_REPEATS to MAX_REPEATS, between runs: once is kept as nothing, as picks were kept before. */
  setRepeats(times: number) {
    const repeats = readRepeats(Math.max(MIN_REPEATS, Math.min(MAX_REPEATS, times)));
    const { picks } = this;
    this.#set(picks.playing === 'spider' ? { ...picks, spider: { ...once(picks.spider), ...repeats } } : { ...picks, scale: { ...once(picks.scale), ...repeats } });
  }

  /** Sets the note value of the exercise on the stage, between runs: one it's played in (see noteValuesFor). */
  setNotes(notes: NoteValue) {
    if (!noteValuesFor(this.exercise).includes(notes)) return;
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

  /** Shows the fingers' names under the stage's neck, or hides them: at any time, a run under way included, which it leaves as it is. */
  showFingers(on: boolean) {
    this.picks = { ...this.picks, fingers: on };
    this.#save();
  }

  /** Space: starts or stops a run. */
  toggle() {
    this.#endPreview();
    this.looking = null;
    if (this.runner.running) this.runner.stop('Stopped.');
    else {
      this.last = null;
      this.runner.start(this.run);
    }
  }

  stop(message = '') {
    this.#endPreview();
    this.looking = null;
    this.runner.stop(message);
  }

  /** Brings a note of the run to the tab strip's line, with no run or preview under way. */
  look(note: number) {
    if (!this.runner.running && this.preview === null) this.looking = note;
  }

  /**
   * Starts a preview of the exercise on the stage, or stops the one under way: the stage steps
   * through the run's notes once through, one after the other, a note every PREVIEW_STEP_MS, to
   * show how it's played, its neck a note at a time and its tab sliding as a run's does
   * (previewPlace, see TabStrip). Nothing sounds, nothing is listened for and nothing is kept. A
   * run, or another pick, ends it. Stopped, or at its last note, it leaves the tab strip where it
   * was (see looking).
   */
  togglePreview() {
    if (this.runner.running) return;
    if (this.preview !== null) return this.#endPreview();
    const last = this.staged.run.repeats[0].notes.length - 1;
    const start = performance.now();
    this.looking = null;
    this.preview = 0;
    this.previewPlace = 0;
    this.#stopPreview = eachFrame(() => {
      const place = (performance.now() - start) / PREVIEW_STEP_MS;
      if (place >= last + 1) return this.#endPreview();
      this.previewPlace = Math.min(place, last);
      this.preview = Math.floor(this.previewPlace);
    });
  }

  #endPreview() {
    this.#stopPreview?.();
    this.#stopPreview = null;
    if (this.preview !== null) this.looking = this.preview;
    this.preview = null;
    this.previewPlace = 0;
  }

  frame(frame: Frame) {
    this.runner.frame(frame);
  }

  /** New picks, between runs: any preview ends, and the last run's notes, verdict and record go. */
  #set(picks: DrillPicks) {
    if (this.runner.running) return;
    this.#endPreview();
    this.picks = picks;
    this.runner.clear();
    this.verdict = null;
    this.last = null;
    this.looking = null;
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
    this.looking = null;
    this.runs += 1;
    this.last = runRecord(run, { ...exercise, ladder: this.picks.ladder, today: exercise.kind === 'spider' && today.active === 'spider', repeats: this.repeats });
    drillHistory.record(this.last);
    practice.record('exercise', plan.length + COUNT_IN * plan.beat);
    if (exercise.kind === 'spider') today.walked();
  }

  #save() {
    writeJson(PICKS_KEY, keptPicks(this.picks));
  }
}

export const drills = new Drills();
