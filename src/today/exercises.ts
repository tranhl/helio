/**
 * The exercises timed note by note: what notes each plays, in order, and how the walk's neck
 * shows them. The spider walk (played in Drills) crosses the strings in groups of four notes,
 * one finger to a fret, in a pattern; the scale (played in Today, and in Drills) goes through a
 * box of a key, G major in Today (see scale.ts), in one of four patterns.
 */
import { boxIn, degreeOf, fingerSaid, G_MAJOR, midiAt, notesOf } from '../learn/scale/scale.ts';
import type { BoxNumber, Key, Place } from '../learn/scale/scale.types.ts';
import { rightInTime, worstGrade } from './timing.ts';
import type { Finger, FingerOrder, NeckNote, PlaceTally, RunGroup, RunNote, RunPass, ScalePattern, SpiderPattern, SpiderShape, StageRun, StringUp, TimedExercise, WalkNote } from './today.types.ts';
import type { NoteGrade } from './timing.types.ts';

/** The finger orders Today's plan turns through, each on one string, the same both ways; and Drills offers as buttons, on Basic. */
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

/** The pattern on one string, in an order, the same both ways, in place: the walk Today plays. */
export const simplePattern = (order: FingerOrder): SpiderPattern => ({ order, strings: ONE_STRING, reverse: false, mirror: false, upTheNeck: false });

export const onOneString = (strings: SpiderShape) => strings.every((s) => s === 0);

/**
 * Whether Basic shows the pattern, kept plainest (see plainest): a Finger order button's order, on
 * one string, where Mirror plays what Reverse does, so it's off and Reverse is as set.
 */
export const isSimple = (pattern: SpiderPattern) => SIMPLE_ORDERS.includes(pattern.order) && onOneString(pattern.strings);

/** Whether a pattern plays the walk Today plays (see simplePattern): Basic's, the same both ways, in place. */
export const isTodays = (pattern: SpiderPattern) => isSimple(pattern) && !pattern.upTheNeck && !plainest(pattern).reverse;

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
 * the order played, read the same both ways (on one string, say), mirroring the shape plays
 * what reversing the group does, and doing both plays it as on the way down: in place and up
 * the neck alike.
 */
export function plainest(pattern: SpiderPattern): SpiderPattern {
  const strings = fingersOf(pattern.order).map((finger) => pattern.strings[finger - 1]);
  if (strings.some((s, k) => s !== strings[3 - k])) return pattern;
  return { ...pattern, reverse: pattern.reverse !== pattern.mirror, mirror: false };
}

/**
 * A pattern as a word, as it's kept and keyed (see ladderKey): the order; across strings, a dot
 * and each finger's string; then r if reversed, m if mirrored and u if up the neck. On one string
 * the same both ways in place it's the order alone, as the walk was kept before it had patterns:
 * 1324, 1324.0101rm, 1324ru.
 */
export const patternCode = ({ order, strings, reverse, mirror, upTheNeck }: SpiderPattern) =>
  `${order}${onOneString(strings) ? '' : `.${strings.join('')}`}${reverse ? 'r' : ''}${mirror ? 'm' : ''}${upTheNeck ? 'u' : ''}`;

/** A pattern kept as a word (see patternCode), read back; null for a word patternCode doesn't write. */
export function readPattern(code: unknown): SpiderPattern | null {
  const [, order, shape, reverse, mirror, up] = (typeof code === 'string' && /^(\d{4})(?:\.([0-3]{4}))?(r?)(m?)(u?)$/.exec(code)) || [];
  if (!isFingerOrder(order)) return null;
  const strings = shape ? ([...shape].map(Number) as unknown as SpiderShape) : ONE_STRING;
  const pattern: SpiderPattern = { order, strings, reverse: reverse === 'r', mirror: mirror === 'm', upTheNeck: up === 'u' };
  return Math.min(...strings) === 0 && patternCode(pattern) === code ? pattern : null;
}

/** Where the walk on one string turns: its top group is on the high e, five strings up. */
const ONE_STRING_TOP = 5;

/** The index finger's fret the last time a walk up the neck goes across: the pinky on the 12th. */
const TOP_INDEX = 12 - 3;

const samePlace = (a: Place | undefined, b: Place) => a?.string === b.string && a.fret === b.fret;

/**
 * The spider walk, each time across the strings, in groups of four notes: in each, the fingers in
 * the pattern's order, each on its fret (the index on the hand's, the pinky 3 up) and its string
 * in the pattern's shape. Each time across goes down a string a group, from the low E till the
 * group's highest string is the high e, as the pattern has it on the way down; or back up to the
 * low E, as the pattern has it on the way back. Down, then back, and so on.
 *
 * In place, the hand stays on `fret`. A shape that turns sooner than one string goes down and
 * back again, as many times as would bring its run nearest the walk on one string's length were
 * its end groups played once (a tie the longer), bouncing off the low E as off the high e. The
 * walk turns on the group at each end: where the way back plays it otherwise (reversed or
 * mirrored), it's played as on the way down, then as on the way back (at the low E between times
 * down and back, the other way round). Where the way back plays it as the way down does, it's
 * played once, in the time across that gets there first. On one string, the same both ways: each
 * string fingered in the pattern's order, low E to high e and back, the high e once.
 *
 * Up the neck, the hand starts on `fret` and is a fret higher each time across, till it has gone
 * across with the pinky on the 12th: once for each fret the index finger is on, the run ending
 * where that time across does. Each end string is played both times across that meet there, its
 * notes a fret apart. From fret 5 in 1 2 3 4, reversed, each string goes 5 6 7 8, 9 8 7 6,
 * 7 8 9 10, 11 10 9 8, 9 10 11 12.
 */
export function spiderRun(fret: number, pattern: SpiderPattern = simplePattern('1234')): StageRun<WalkNote> {
  const down = fingersOf(pattern.order).map((finger) => ({ finger, string: pattern.strings[finger - 1] }));
  // Back up, mirrored: each note keeps its string, and the fingers run backwards, which flips the shape. Reversed: each group is played backwards.
  const mirrored = pattern.mirror ? down.map((step, k) => ({ ...step, finger: down[3 - k].finger })) : down;
  const up = pattern.reverse ? mirrored.toReversed() : mirrored;
  const top = ONE_STRING_TOP - Math.max(...pattern.strings); // the lowest string of the group at the turn
  const bases = Array.from({ length: top + 1 }, (_, i) => i); // the lowest string of each group down, from the low E's to the top's
  // The index finger's fret each time across. In place, down and back as many times as bring top × laps, and so the run's
  // length, nearest one string's; a tie rounds up, to the longer run. Up the neck, a fret higher each time, to the top.
  const laps = Math.round(ONE_STRING_TOP / top);
  const hands = pattern.upTheNeck ? Array.from({ length: TOP_INDEX - fret + 1 }, (_, k) => fret + k) : Array<number>(2 * laps).fill(fret);
  const run: StageRun<WalkNote> = { repeats: [], passes: [], groups: [], notes: [] };
  let before: Place[] = []; // the group before, played or not
  hands.forEach((hand, p) => {
    const [way, steps, from] = p % 2 ? (['back', up, bases.toReversed()] as const) : (['down', down, bases] as const);
    const pass: RunPass<WalkNote> = { i: p, repeat: 0, way, from: hand, to: hand + 3, groups: [] };
    for (const base of from) {
      const places = steps.map(({ finger, string }) => ({ finger, string: base + string, fret: hand + finger - 1 }));
      // A group played twice running, at an end where the way back plays it as the way down does, is played once. Up the neck the hand has moved: never.
      const again = places.every((place, k) => samePlace(before[k], place));
      before = places;
      if (again) continue;
      const [g, first] = [run.groups.length, run.notes.length];
      const group: RunGroup<WalkNote> = { i: g, notes: places.map(({ string, fret, finger }, k) => ({ string, fret, finger, order: k + 1, i: first + k, group: g, pass: p })) };
      pass.groups.push(group);
      run.groups.push(group);
      run.notes.push(...group.notes);
    }
    run.passes.push(pass);
  });
  run.repeats.push({ i: 0, lead: 0, passes: run.passes, notes: run.notes });
  return run;
}

/** The spider walk's places, in the order played (see spiderRun). */
export const spiderWalk = (fret: number, pattern: SpiderPattern = simplePattern('1234')): Place[] => spiderRun(fret, pattern).notes.map(({ string, fret }) => ({ string, fret }));

/**
 * Whether note `i` of a run is in view, with note `now` the one to play (−1 before a run,
 * Infinity after), and `groups` each note's group (see NeckNote): the notes of the group being
 * played and of the next. Before a run, the first two groups'; after it, every note.
 */
export function inView(i: number, now: number, groups: readonly number[]): boolean {
  if (now === Infinity) return true;
  const ahead = groups[i] - groups[Math.max(0, now)];
  return ahead === 0 || ahead === 1;
}

/**
 * Where each note of a run sits in the pile at its place on the neck, with note `now` the one
 * to play (−1 before a run, Infinity after), and `groups` each note's group: 0 in front, the
 * notes to come there behind it (1, 2, …) and those played before it (−1, −2, …). In front is the
 * next note to play there once it's in view (see inView); until then the last one played there,
 * or the first, before any is.
 */
export function stackDepths(places: Place[], now: number, groups: readonly number[]): number[] {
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

/**
 * How a run went at each place it played, by 'string:fret', from its notes' places and grades in
 * the order played: how many notes it played there, how many weren't right and in time, and the
 * worst of those, or of them all where every one was.
 */
export function tallyPlaces(places: Place[], grades: readonly NoteGrade[]): Map<string, PlaceTally> {
  const at = new Map<string, NoteGrade[]>();
  places.forEach(({ string, fret }, i) => at.set(`${string}:${fret}`, [...(at.get(`${string}:${fret}`) ?? []), grades[i]]));
  return new Map(
    [...at].map(([place, all]) => {
      const off = all.filter((grade) => !rightInTime(grade));
      return [place, { played: all.length, off: off.length, worst: worstGrade(off.length ? off : all) }];
    }),
  );
}

/** Runs of `size` notes, each starting a note further on: 1 2 3, 2 3 4, … */
const runsOf = <T>(notes: T[], size: number): T[][] => notes.slice(0, notes.length - size + 1).map((_, i) => notes.slice(i, i + size));

/** Each note, then the one after next: 1 3, 2 4, … */
const thirds = <T>(notes: T[]): T[][] => notes.slice(0, -2).map((note, i) => [note, notes[i + 2]]);

/** Each string's notes in turn. */
const byString = (notes: Place[]): Place[][] =>
  notes.reduce<Place[][]>((strings, note) => {
    const last = strings.at(-1);
    if (last?.[0].string === note.string) last.push(note);
    else strings.push([note]);
    return strings;
  }, []);

/** A note played twice running is dropped, its group a note shorter: where a scale played straight ends its way up on the note its way down starts. */
const withoutRepeats = (groups: Place[][]): Place[][] =>
  groups.map((group, g) => group.filter((place, i) => !samePlace(i ? group[i - 1] : groups[g - 1]?.at(-1), place))).filter((group) => group.length);

/**
 * A box of a key played in a pattern, its way up from its lowest note and its way down to it, in
 * the groups the hand plays it in: in threes or fours, each run of three or four notes; in thirds,
 * each note and the one after next; straight, each string's notes, the top string's once up and
 * once down.
 *
 * The top note ends the way up and starts the way down. Straight, it's played once, on the way
 * up, and the way down's first group is a note shorter. In threes, fours and thirds it's played
 * both times, as these are usually practised (6 7 8, then 8 7 6), so every group is whole and a
 * group starts where the one before it did against the click, down as up: with a group to a
 * click, each on one. Played once, the whole way down sat a note off the click.
 */
function scaleWays(box: BoxNumber, pattern: ScalePattern, key: Key): [up: Place[][], down: Place[][]] {
  const notes: Place[] = notesOf(boxIn(box, key)).map(({ string, fret }) => ({ string, fret }));
  const way = { straight: byString, threes: (n: Place[]) => runsOf(n, 3), fours: (n: Place[]) => runsOf(n, 4), thirds }[pattern];
  const [up, down] = [way(notes), way(notes.toReversed())];
  if (pattern !== 'straight') return [up, down];
  const groups = withoutRepeats([...up, ...down]);
  return [groups.slice(0, up.length), groups.slice(up.length)]; // no note follows itself on the way up, so its groups are all there
}

/** A box of a key played in a pattern, up then down, in the groups the hand plays it in (see scaleWays). */
export const scaleGroups = (box: BoxNumber, pattern: ScalePattern, key: Key = G_MAJOR): Place[][] => scaleWays(box, pattern, key).flat();

/**
 * A scale as its stage reads it (see StageRun): its way up, then its way down, each on the box's
 * frets, lowest to highest, in the groups the hand plays it in (see scaleWays).
 */
export function scaleHalves(box: BoxNumber, pattern: ScalePattern, key: Key = G_MAJOR): StageRun {
  const ways = scaleWays(box, pattern, key);
  const frets = ways.flat(2).map((place) => place.fret);
  const [from, to] = [Math.min(...frets), Math.max(...frets)];
  const run: StageRun = { repeats: [], passes: [], groups: [], notes: [] };
  ways.forEach((groups, p) => {
    const pass: RunPass = { i: p, repeat: 0, way: p ? 'down' : 'up', from, to, groups: [] };
    for (const places of groups) {
      const [g, first] = [run.groups.length, run.notes.length];
      const group: RunGroup = { i: g, notes: places.map(({ string, fret }, k) => ({ string, fret, i: first + k, group: g, pass: p })) };
      pass.groups.push(group);
      run.groups.push(group);
      run.notes.push(...group.notes);
    }
    run.passes.push(pass);
  });
  run.repeats.push({ i: 0, lead: 0, passes: run.passes, notes: run.notes });
  return run;
}

/** A box of a key, G major unless another is given, played in a pattern: up from its lowest note, then down to it. */
export const scaleRun = (box: BoxNumber, pattern: ScalePattern, key: Key = G_MAJOR): Place[] => scaleGroups(box, pattern, key).flat();

/** Where each note of a timed exercise is played, in order. */
export const placesOf = (exercise: TimedExercise): Place[] =>
  exercise.kind === 'spider' ? spiderWalk(exercise.fret, exercise.pattern) : scaleRun(exercise.box, exercise.pattern, exercise.key);

/** A note of the spider walk as the neck shows it (see neckNotes): numbered by when it's played in its group of four, its finger in its title. */
export const walkSquare = ({ group, order, finger }: WalkNote): NeckNote => ({ group, label: String(order), title: `finger ${finger}, played ${order} of 4` });

/** A note of a box of a scale in `key` as the neck shows it (see neckNotes): numbered by its place in the key's scale, 1 the root, its finger in its title. */
export const scaleSquare = (number: BoxNumber, key: Key) => {
  const box = boxIn(number, key);
  return ({ group, string, fret }: RunNote): NeckNote => {
    const degree = degreeOf(midiAt({ string, fret }), key);
    return { group, label: String(degree), title: `number ${degree} in the scale, ${fingerSaid(box, fret)}` };
  };
};

/**
 * Each note of a timed exercise as the walk's neck shows it (see NeckNote), in the order of
 * placesOf. The spider walk's are in its groups of four (see spiderRun), each numbered by when
 * it's played in its group (so on one string the squares read the finger order: 1 3 2 4 reads
 * 1 3 2 4 across the frets), its finger in its title. A scale's are in the groups it's played in
 * (see scaleGroups), each numbered by its place in the key's scale, 1 the root, its finger in its
 * title.
 */
export function neckNotes(exercise: TimedExercise): NeckNote[] {
  if (exercise.kind === 'spider') return spiderRun(exercise.fret, exercise.pattern).notes.map(walkSquare);
  return scaleHalves(exercise.box, exercise.pattern, exercise.key).notes.map(scaleSquare(exercise.box, exercise.key));
}
