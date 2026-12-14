/**
 * The tempo ladder each timed exercise climbs (see plan.ts), kept in this browser. Today and
 * Drills both play the spider walk and the scale, so they step the same rungs, through this one store.
 */
import { clampBpm, climb, judgeRun, ladderKey, rungOf, sanitizeLadder } from './plan.ts';
import { readJson, storageKey, writeJson } from '../common/storage.ts';
import type { Ladder, Rung, RunVerdict, TimedExercise } from './today.types.ts';
import type { NoteResult } from './timing.types.ts';

const LADDER_KEY = storageKey('ladder:v1');

class TempoLadder {
  rungs = $state.raw<Ladder>(sanitizeLadder(readJson(LADDER_KEY)));

  /** The exercise's rung: its tempo, and the runs in a row there, clean or messy. */
  rung(exercise: TimedExercise): Rung {
    return rungOf(this.rungs, ladderKey(exercise));
  }

  /** A run of the exercise played to the end: the ladder a step up, down or not at all, and how the run went. */
  step(exercise: TimedExercise, results: NoteResult[]): RunVerdict {
    const verdict = judgeRun(results);
    const from = this.rung(exercise);
    const to = climb(from, verdict.clean);
    this.#put(exercise, to);
    return { ...verdict, step: { from, to } };
  }

  /** The exercise's rung moved to a tempo set by hand: its runs start over there. */
  set(exercise: TimedExercise, bpm: number) {
    this.#put(exercise, { bpm: clampBpm(bpm), clean: 0, messy: 0 });
  }

  #put(exercise: TimedExercise, rung: Rung) {
    this.rungs = { ...this.rungs, [ladderKey(exercise)]: rung };
    writeJson(LADDER_KEY, this.rungs);
  }
}

export const ladder = new TempoLadder();
