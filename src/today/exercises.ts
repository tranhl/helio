/**
 * The exercises Today times note by note: what notes each plays, in order. The spider walk
 * crosses the strings one finger to a fret; the scale goes through a box of G major (see
 * scale.ts) in one of four patterns.
 */
import { boxIn, G_MAJOR, notesOf } from '../learn/scale/scale.ts';
import type { BoxNumber, Place } from '../learn/scale/scale.types.ts';
import type { ScalePattern, SpiderPattern, TimedExercise } from './today.types.ts';

export const SPIDER_PATTERNS: SpiderPattern[] = ['1234', '1324', '1423'];
export const SCALE_PATTERNS: ScalePattern[] = ['straight', 'threes', 'fours', 'thirds'];

export const SCALE_PATTERN_NAMES: Record<ScalePattern, string> = {
  straight: 'up and back down',
  threes: 'in threes',
  fours: 'in fours',
  thirds: 'in thirds',
};

/**
 * The spider walk: on each string, low E to high e, fingers in the pattern's order on frets
 * `fret` to `fret + 3`; then up a fret and back across the strings, high e to low E, each in
 * the pattern's order again, so the order picked is drilled both ways.
 */
export function spiderWalk(fret: number, pattern: SpiderPattern = '1234'): Place[] {
  const fingers = [...pattern].map(Number);
  const across = (from: number, strings: number[]) => strings.flatMap((string) => fingers.map((finger) => ({ string, fret: from + finger - 1 })));
  return [...across(fret, [0, 1, 2, 3, 4, 5]), ...across(fret + 1, [5, 4, 3, 2, 1, 0])];
}

/** The finger (1 the index to 4 the pinky) for each note of a spider walk from `fret`: a fret higher on the way back. */
export const spiderFingers = (fret: number, walk: Place[]): number[] => walk.map((place, i) => place.fret - fret - (i >= walk.length / 2 ? 1 : 0) + 1);

/** The spider walk plays four notes on each string. */
const PER_STRING = 4;

/** When note `i` of a spider walk is played on its string: 1 for the first of its four, to 4. */
export const orderOnString = (i: number): number => (i % PER_STRING) + 1;

/**
 * Whether note `i` of a spider walk is in view, with note `now` the one to play (−1 before a
 * run, Infinity after): the four on the string being played and the four on the next. Before a
 * run, the first two strings'; after it, every note.
 */
export function inView(i: number, now: number): boolean {
  if (now === Infinity) return true;
  const ahead = Math.floor(i / PER_STRING) - Math.floor(Math.max(0, now) / PER_STRING);
  return ahead === 0 || ahead === 1;
}

/**
 * Where each note of a run sits in the pile at its place on the neck, with note `now` the one
 * to play (−1 before a run, Infinity after): 0 in front, the notes to come there behind it
 * (1, 2, …) and those played before it (−1, −2, …). In front is the next note to play there once
 * it's in view; until then the last one played there, or the first, before any is.
 */
export function stackDepths(places: Place[], now: number): number[] {
  const at = new Map<string, number[]>();
  places.forEach((place, i) => {
    const key = `${place.string}:${place.fret}`;
    at.set(key, [...(at.get(key) ?? []), i]);
  });
  const depths = Array<number>(places.length);
  for (const notes of at.values()) {
    const due = notes.filter((i) => i <= now || inView(i, now)); // the first few, in order
    const next = due.findIndex((i) => i >= now);
    const front = next >= 0 ? next : Math.max(0, due.length - 1);
    notes.forEach((i, k) => (depths[i] = k - front));
  }
  return depths;
}

/** Groups of `size` notes, each starting a note further on: 1 2 3, 2 3 4, … */
const groups = <T>(notes: T[], size: number): T[] => notes.slice(0, notes.length - size + 1).flatMap((_, i) => notes.slice(i, i + size));

/** Each note, then the one after next: 1 3, 2 4, … */
const thirds = <T>(notes: T[]): T[] => notes.slice(0, -2).flatMap((note, i) => [note, notes[i + 2]]);

/** A note played twice running is dropped: where the way up ends on the note the way down starts. */
const withoutRepeats = (places: Place[]): Place[] => places.filter((p, i) => i === 0 || p.string !== places[i - 1].string || p.fret !== places[i - 1].fret);

/** A box of G major played in a pattern: up from its lowest note, then down to it. */
export function scaleRun(box: BoxNumber, pattern: ScalePattern): Place[] {
  const notes: Place[] = notesOf(boxIn(box, G_MAJOR)).map(({ string, fret }) => ({ string, fret }));
  const down = notes.toReversed();
  const way = { straight: (n: Place[]) => n, threes: (n: Place[]) => groups(n, 3), fours: (n: Place[]) => groups(n, 4), thirds }[pattern];
  return withoutRepeats([...way(notes), ...way(down)]);
}

/** The notes an exercise plays. */
export const placesOf = (exercise: TimedExercise): Place[] =>
  exercise.kind === 'spider' ? spiderWalk(exercise.fret, exercise.pattern) : scaleRun(exercise.box, exercise.pattern);

/** The exercise's name: 'Spider walk, 1 3 2 4' or 'Box 2, in threes'. */
export const exerciseName = (exercise: TimedExercise): string =>
  exercise.kind === 'spider' ? `Spider walk, ${[...exercise.pattern].join(' ')}` : `Box ${exercise.box}, ${SCALE_PATTERN_NAMES[exercise.pattern]}`;
