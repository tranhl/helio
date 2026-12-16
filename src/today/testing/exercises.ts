/** What the exercises.*.test.ts files share: places as text, a walk or a pattern from its parts, and every finger order, shape and pattern. */
import { isFingerOrder, neckNotes } from '../exercises.ts';
import type { FingerOrder, NoteValue, SpiderPattern, SpiderShape, StringUp, TimedExercise } from '../today.types.ts';

export const frets = (places: { string: number; fret: number }[]) => places.map((p) => `${p.string}:${p.fret}`).join(' ');

export const walk = (fret: number, pattern: SpiderPattern, notes: NoteValue = 'eighths'): TimedExercise => ({ kind: 'spider', pattern, fret, notes });

/** Each note's group, as the neck has it. */
export const groupsOf = (exercise: TimedExercise) => neckNotes(exercise).map((note) => note.group);

/** Every finger order, and every shape (its lowest string 0). */
export const ORDERS = Array.from({ length: 4321 - 1234 + 1 }, (_, i) => String(1234 + i)).filter(isFingerOrder);
const STRING_UPS: StringUp[] = [0, 1, 2, 3];
export const ALL_SHAPES = STRING_UPS.flatMap((a) => STRING_UPS.flatMap((b) => STRING_UPS.flatMap((c) => STRING_UPS.map((d): SpiderShape => [a, b, c, d])))).filter(
  (shape) => Math.min(...shape) === 0,
);
export const EVERY_PATTERN: SpiderPattern[] = ORDERS.flatMap((order) =>
  ALL_SHAPES.flatMap((strings) =>
    [false, true].flatMap((reverse) => [false, true].flatMap((mirror) => [false, true].map((upTheNeck) => ({ order, strings, reverse, mirror, upTheNeck })))),
  ),
);

export const pattern = (order: FingerOrder, strings: SpiderShape, way: { reverse?: boolean; mirror?: boolean; upTheNeck?: boolean } = {}): SpiderPattern => ({
  order,
  strings,
  reverse: way.reverse ?? false,
  mirror: way.mirror ?? false,
  upTheNeck: way.upTheNeck ?? false,
});
