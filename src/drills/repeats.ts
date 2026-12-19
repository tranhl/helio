/**
 * A Drills exercise played several times through in one run, with no stop: one count-in, the
 * click steady, and each time through after the first joined on as the exercise already turns at
 * its far end (see the joins). Each exercise keeps its own times through with its picks; a ladder,
 * and everything saved, is the exercise's, whatever its times through.
 */
import { scaleHalves, scaleSquare, spiderRun, walkSquare } from '../today/exercises.ts';
import type { DrillExercise } from './drills.types.ts';
import type { Join, Staged } from './repeats.types.ts';
import type { NoteSpan, RunNote, RunPass, RunRepeat, ScalePattern, StageRun } from '../today/today.types.ts';

/** The fewest and the most times through a run plays. */
export const MIN_REPEATS = 1;
export const MAX_REPEATS = 8;

/** Times through as kept, in picks or a saved run: a whole number from 2 to MAX_REPEATS. Anything else is once through, kept as nothing, as everything was kept before. */
export const readRepeats = (raw: unknown): { repeats?: number } => (Number.isInteger(raw) && Number(raw) > MIN_REPEATS && Number(raw) <= MAX_REPEATS ? { repeats: Number(raw) } : {});

/** Times through, as picked or saved: none kept is once. */
export const timesThrough = ({ repeats }: { repeats?: number }) => repeats ?? MIN_REPEATS;

const samePlace = (a: RunNote | undefined, b: RunNote) => a?.string === b.string && a.fret === b.fret;

/**
 * The spider walk goes round again as it turns at the high e: a group played as the one before
 * it is played once (the plain walk, at the low E: the next time starts on the A string); one
 * played otherwise (reversed or mirrored) is played both ways, its first note struck again where
 * Reverse puts it, as at the high e. Up the neck the hand has moved back: both are played.
 */
const walkJoin: Join = (before, first) => (first.length === before.length && first.every((note, k) => samePlace(before[k], note)) ? [] : first);

/**
 * A scale goes round again as it turns at its top (see scaleWays). Its lowest note ends one time
 * through and starts the next: straight, it's played once; in threes, fours and thirds both
 * times, every group whole, so each time through starts where the first did against the click.
 */
const scaleJoin = (pattern: ScalePattern): Join => (before, first) => (pattern === 'straight' && samePlace(before.at(-1), first[0]) ? first.slice(1) : first);

/**
 * A run of `once` played `times` times through: each time its passes, groups and notes again,
 * numbered on through the run, but for the first group of each time after the first, which plays
 * what `join` keeps of it after the group before. What it leaves out is its time's `lead`. Once
 * through, `once` itself.
 */
function repeated<N extends RunNote>(once: StageRun<N>, times: number, join: Join): StageRun<N> {
  if (times <= MIN_REPEATS) return once;
  const run: StageRun<N> = { repeats: [], passes: [], groups: [], notes: [] };
  for (let r = 0; r < times; r++) {
    const repeat: RunRepeat<N> = { i: r, lead: 0, passes: [], notes: [] };
    for (const each of once.passes) {
      const pass: RunPass<N> = { ...each, i: run.passes.length, repeat: r, groups: [] };
      for (const group of each.groups) {
        const played = r && group === once.groups[0] ? join(run.groups.at(-1)!.notes, group.notes) : group.notes;
        if (group === once.groups[0]) repeat.lead = group.notes.length - played.length;
        if (!played.length) continue;
        const g = run.groups.length;
        const notes = played.map((note, k) => ({ ...note, i: run.notes.length + k, group: g, pass: pass.i }));
        const copy = { ...group, i: g, notes };
        pass.groups.push(copy);
        run.groups.push(copy);
        run.notes.push(...notes);
        repeat.notes.push(...notes);
      }
      if (!pass.groups.length) continue;
      run.passes.push(pass);
      repeat.passes.push(pass);
    }
    run.repeats.push(repeat);
  }
  return run;
}

/**
 * An exercise as Drills plays it `times` times through, and as its stage reads it: each time
 * through, pass, group and note (see StageRun), and each note's square on the neck (see
 * neckNotes). Once through, it's the exercise as it always was.
 */
export function repeatRun(exercise: DrillExercise, times: number): Staged {
  if (exercise.kind === 'spider') {
    const run = repeated(spiderRun(exercise.fret, exercise.pattern), times, walkJoin);
    return { run, neck: run.notes.map(walkSquare) };
  }
  const run = repeated(scaleHalves(exercise.box, exercise.pattern, exercise.key), times, scaleJoin(exercise.pattern));
  return { run, neck: run.notes.map(scaleSquare(exercise.box, exercise.key)) };
}

/**
 * The notes the stage's neck holds with note `at` at the tab's line: its time through, and the
 * group after it, across the join, so that a place is never piled deeper than once through piles
 * it. Once through, every note.
 */
export function neckSpan({ repeats, passes, notes }: StageRun, at: number): NoteSpan {
  const repeat = repeats[passes[notes[at].pass].repeat];
  const next = repeats[repeat.i + 1];
  return { from: repeat.notes[0].i, to: next ? next.passes[0].groups[0].notes.at(-1)!.i + 1 : notes.length };
}
