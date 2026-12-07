/**
 * The Drills view (dev only; see env.ts): the spider walk on its own, as long as the player
 * likes, in the finger order, from the fret and in the note value picked. Each run is played at its rung of the
 * tempo ladder, the one Today climbs too (see ladder.svelte.ts), or with the ladder off at a
 * tempo of the player's; either way it counts on the grid.
 */
import { DEFAULT_PICKS, sanitizePicks } from './drills.ts';
import { NoteRunner } from '../today/runner.svelte.ts';
import { ladder } from '../today/ladder.svelte.ts';
import { clampBpm, judgeRun, PER_BEAT } from '../today/plan.ts';
import { COUNT_IN, planRun } from '../today/timing.ts';
import { practice } from '../today/log/log.svelte.ts';
import { readJson, storageKey, writeJson } from '../common/storage.ts';
import { spiderWalk } from '../today/exercises.ts';
import type { DrillPicks } from './drills.types.ts';
import type { FinishedRun, TimingPlan } from '../today/timing.types.ts';
import type { Frame } from '../common/audio/listener.types.ts';
import type { Rung, RunVerdict, TimedExercise } from '../today/today.types.ts';

const PICKS_KEY = storageKey('drills:v1');

class Drills {
  picks = $state<DrillPicks>(sanitizePicks(readJson(PICKS_KEY) ?? DEFAULT_PICKS));
  /** How the last run went. */
  verdict = $state.raw<RunVerdict | null>(null);
  /** Runs played to the end on this visit. */
  runs = $state(0);
  runner = new NoteRunner((run) => this.#ran(run));

  get exercise(): TimedExercise {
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

  /** Picks another finger order, fret or note value, between runs; the last run's notes and verdict go. */
  set(picks: Partial<DrillPicks>) {
    if (this.runner.running) return;
    this.picks = { ...this.picks, ...picks };
    this.runner.clear();
    this.verdict = null;
    writeJson(PICKS_KEY, this.picks);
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
    if (this.runner.running) this.runner.stop('Stopped.');
    else this.runner.start(this.run);
  }

  stop(message = '') {
    this.runner.stop(message);
  }

  frame(frame: Frame) {
    this.runner.frame(frame);
  }

  /** A run played to the end: how it went (on the ladder, its next rung), and a contribution. */
  #ran({ plan, results }: FinishedRun) {
    this.verdict = this.picks.ladder ? ladder.step(this.exercise, results) : judgeRun(results);
    this.runs += 1;
    practice.record('exercise', plan.length + COUNT_IN * plan.beat);
  }
}

export const drills = new Drills();
