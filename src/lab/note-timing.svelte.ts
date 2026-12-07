/**
 * The Note timing view (dev only; see env.ts): play the spider walk with the click, and see
 * how well the app times each note and hears its pitch, at any tempo. The run itself is
 * Today's (see runner.svelte.ts); this keeps the tempo chosen, and every run to copy out.
 */
import { NoteRunner } from '../today/runner.svelte.ts';
import { planRun, recordRun } from '../today/timing.ts';
import { spiderWalk } from '../today/exercises.ts';
import type { Frame } from '../common/audio/listener.types.ts';
import type { FinishedRun, Tempo, TimingPlan, TimingRecord } from '../today/timing.types.ts';

/** A run, kept: with the fret the walk started on. */
export type LabRecord = TimingRecord & { fret: number };

class NoteTiming {
  bpm = $state(60);
  perBeat = $state(2);
  fret = $state(1);
  /** Finished runs, newest first. */
  runs = $state.raw<LabRecord[]>([]);
  runner = new NoteRunner((run) => this.#keep(run));

  /** The run Start will play. */
  get plan(): TimingPlan {
    return planRun(spiderWalk(this.fret), { bpm: this.bpm, perBeat: this.perBeat });
  }

  /** Changes the tempo, the notes to each click or the starting fret, between runs. */
  set(changes: Partial<Tempo & { fret: number }>) {
    if (this.runner.running) return;
    Object.assign(this, changes);
    this.runner.clear();
  }

  toggle() {
    if (this.runner.running) this.runner.stop('Stopped.');
    else this.runner.start(this.plan);
  }

  stop(message = '') {
    this.runner.stop(message);
  }

  frame(frame: Frame) {
    this.runner.frame(frame);
  }

  #keep({ plan, results, extras }: FinishedRun) {
    this.runs = [{ ...recordRun(plan, results, extras), fret: this.fret }, ...this.runs];
  }
}

export const noteTiming = new NoteTiming();
