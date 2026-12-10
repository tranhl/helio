/**
 * The exercises timed note by note: what notes each plays, in order. The spider walk (played in
 * Drills) crosses the strings in groups of four notes, one finger to a fret, in a pattern; the
 * scale (played in Today) goes through a box of G major (see scale.ts) in one of four patterns.
 */
import { boxIn, G_MAJOR, notesOf } from '../learn/scale/scale.ts';
import type { BoxNumber, Place } from '../learn/scale/scale.types.ts';
import type { Finger, FingerOrder, ScalePattern, SpiderPattern, SpiderShape, StringUp } from './today.types.ts';

/** The finger orders Today's plan turns through, and Drills offers as buttons: each on one string, the same both ways. */
export const SIMPLE_ORDERS: FingerOrder[] = ['1234', '1324', '1423'];
/** The orders the pattern editor lists, before the player's own. */
export const COMMON_ORDERS: FingerOrder[] = ['1234', '1243', '1324', '1342', '1423', '1432', '4321'];
export const SCALE_PATTERNS: ScalePattern[] = ['straight', 'threes', 'fours', 'thirds'];

export const FINGERS: Finger[] = [1, 2, 3, 4];
export const ONE_STRING: SpiderShape = [0, 0, 0, 0];

/** The shapes the pattern editor offers, by name. */
export const SHAPES: { name: string; strings: SpiderShape }[] = [
  { name: 'One string', strings: ONE_STRING },
  { name: 'Two strings', strings: [0, 1, 0, 1] },
  { name: 'Skip a string', strings: [0, 2, 0, 2] },
  { name: 'Diagonal', strings: [0, 1, 2, 3] },
];

export const SCALE_PATTERN_NAMES: Record<ScalePattern, string> = {
  straight: 'up and back down',
  threes: 'in threes',
  fours: 'in fours',
  thirds: 'in thirds',
};

/** The fingers of an order, in the order played. */
export const fingersOf = (order: FingerOrder): Finger[] => [...order].map(Number) as Finger[];

/** Whether a word is a finger order: 1 to 4, each once. */
export const isFingerOrder = (word: unknown): word is FingerOrder => typeof word === 'string' && /^[1-4]{4}$/.test(word) && new Set(word).size === 4;

/** The pattern on one string, in an order, the same both ways: the walk Today plays. */
export const simplePattern = (order: FingerOrder): SpiderPattern => ({ order, strings: ONE_STRING, reverse: false, mirror: false });

export const onOneString = (strings: SpiderShape) => strings.every((s) => s === 0);

/** Whether a Finger order button plays the pattern: one of theirs, on one string, the same both ways. */
export const isSimple = (pattern: SpiderPattern) => SIMPLE_ORDERS.includes(pattern.order) && onOneString(pattern.strings) && !pattern.reverse && !pattern.mirror;

/** A shape's name, or null for one of the player's own. */
export const shapeName = (strings: SpiderShape) => SHAPES.find((shape) => shape.strings.join('') === strings.join(''))?.name ?? null;

/** A shape with a finger moved to another string, its lowest string then counted as 0. */
export function withFingerOn(strings: SpiderShape, finger: Finger, string: StringUp): SpiderShape {
  const moved = strings.map((s, i) => (i === finger - 1 ? string : s));
  const lowest = Math.min(...moved);
  return moved.map((s) => s - lowest) as unknown as SpiderShape;
}

/**
 * The pattern with the fewest switches on that plays the same notes. Where a group's strings, in
 * the order played, read the same both ways (on one string, say), reversing the fingers plays
 * what mirroring the group does, and doing both plays it as on the way down.
 */
export function plainest(pattern: SpiderPattern): SpiderPattern {
  const strings = fingersOf(pattern.order).map((finger) => pattern.strings[finger - 1]);
  if (strings.some((s, k) => s !== strings[3 - k])) return pattern;
  return { ...pattern, reverse: pattern.reverse !== pattern.mirror, mirror: false };
}

/**
 * A pattern as a word, as it's kept and keyed (see ladderKey): the order; across strings, a dot
 * and each finger's string; then r if reversed and m if mirrored. On one string the same both
 * ways it's the order alone, as the walk was kept before it had patterns: 1324, 1324.0101rm.
 */
export const patternCode = ({ order, strings, reverse, mirror }: SpiderPattern) =>
  `${order}${onOneString(strings) ? '' : `.${strings.join('')}`}${reverse ? 'r' : ''}${mirror ? 'm' : ''}`;

/** A pattern kept as a word (see patternCode), read back; null for a word patternCode doesn't write. */
export function readPattern(code: unknown): SpiderPattern | null {
  const [, order, shape, reverse, mirror] = (typeof code === 'string' && /^(\d{4})(?:\.([0-3]{4}))?(r?)(m?)$/.exec(code)) || [];
  if (!isFingerOrder(order)) return null;
  const strings = shape ? ([...shape].map(Number) as unknown as SpiderShape) : ONE_STRING;
  const pattern: SpiderPattern = { order, strings, reverse: reverse === 'r', mirror: mirror === 'm' };
  return Math.min(...strings) === 0 && patternCode(pattern) === code ? pattern : null;
}

/**
 * The spider walk, in groups of four notes: in each, the fingers in the pattern's order, each on
 * its fret (the index on `fret`, the pinky on `fret + 3`) and its string in the pattern's shape.
 * The groups go down across the strings a string at a time, from the low E till the group's
 * highest string is the high e; then back up to the low E, as the pattern has it on the way back.
 * The top group is played once, at the turn. On one string, the same both ways: each string
 * fingered in the pattern's order, low E to high e and back, the high e once.
 */
export function spiderWalk(fret: number, pattern: SpiderPattern = simplePattern('1234')): Place[] {
  const down = fingersOf(pattern.order).map((finger) => ({ finger, string: pattern.strings[finger - 1] }));
  // Back up, reversed: each note keeps its string, and the fingers run backwards. Mirrored: each group is played backwards.
  const reversed = pattern.reverse ? down.map((step, k) => ({ ...step, finger: down[3 - k].finger })) : down;
  const up = pattern.mirror ? reversed.toReversed() : reversed;
  const top = 5 - Math.max(...pattern.strings); // the lowest string of the group at the turn
  const groups = (steps: typeof down, bases: number[]) => bases.flatMap((base) => steps.map(({ finger, string }) => ({ string: base + string, fret: fret + finger - 1 })));
  const bases = Array.from({ length: top + 1 }, (_, i) => i);
  return [...groups(down, bases), ...groups(up, bases.slice(0, -1).toReversed())];
}

/** The finger (1 the index to 4 the pinky) for each note of a spider walk from `fret`. */
export const spiderFingers = (fret: number, walk: Place[]): number[] => walk.map((place) => place.fret - fret + 1);

/** The spider walk is played in groups of four notes. */
const GROUP = 4;

/** The group of four note `i` of a spider walk is in: 0 for the first. */
export const groupOf = (i: number): number => Math.floor(i / GROUP);

/** When note `i` of a spider walk is played in its group: 1 for the first of its four, to 4. */
export const orderInGroup = (i: number): number => (i % GROUP) + 1;

/**
 * The groups of a spider walk in view at once: on one string, the one being played and the next,
 * a string further on; across strings, where the next would share strings with it and read as
 * one with it, the one being played alone.
 */
export const groupsInView = (walk: Place[]) => (walk.every((place, i) => place.string === walk[i - (i % GROUP)].string) ? 2 : 1);

/**
 * Whether note `i` of a spider walk is in view, with note `now` the one to play (−1 before a
 * run, Infinity after): the four of the group being played, and those of the next while
 * `groups` is 2 (see groupsInView). Before a run, the first group's, or two; after it, every note.
 */
export function inView(i: number, now: number, groups = 2): boolean {
  if (now === Infinity) return true;
  const ahead = groupOf(i) - groupOf(Math.max(0, now));
  return ahead >= 0 && ahead < groups;
}

/**
 * Where each note of a run sits in the pile at its place on the neck, with note `now` the one
 * to play (−1 before a run, Infinity after): 0 in front, the notes to come there behind it
 * (1, 2, …) and those played before it (−1, −2, …). In front is the next note to play there once
 * it's in view; until then the last one played there, or the first, before any is.
 */
export function stackDepths(places: Place[], now: number): number[] {
  const groups = groupsInView(places);
  const at = new Map<string, number[]>();
  places.forEach((place, i) => {
    const key = `${place.string}:${place.fret}`;
    at.set(key, [...(at.get(key) ?? []), i]);
  });
  const depths = Array<number>(places.length);
  for (const notes of at.values()) {
    const due = notes.filter((i) => i <= now || inView(i, now, groups)); // the first few, in order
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

