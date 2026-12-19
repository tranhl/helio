/** The Drills view's picks, reading them back, the ladders listed under the stage, a finger order as it's written, how a walk's way back is marked, where the walk's tab stops once a run is over, its lines in This run, and a scale's keys and patterns as Drills names them. */
import { ladderKey, MAX_BPM, MIN_BPM, NOTE_VALUES, noteValuesFor, readLadderKey, rungOf, SPIDER_FRET, START_BPM, TODAY_NOTES, todayNotes } from '../today/plan.ts';
import { COMMON_ORDERS, isFingerOrder, isTodays, patternCode, plainest, readPattern, SCALE_PATTERNS, simplePattern } from '../today/exercises.ts';
import { BOX_NUMBERS, G_MAJOR, KEYS } from '../learn/scale/scale.ts';
import { rightInTime, worstGrade } from '../today/timing.ts';
import { readRepeats } from './repeats.ts';
import type { DrillExercise, DrillPicks, LadderRow, SpiderPicks, TabLine } from './drills.types.ts';
import type { BoxNumber, Key } from '../learn/scale/scale.types.ts';
import type { FingerOrder, Ladder, NoteValue, PlayedKind, Rung, RunGroup, RunNote, ScalePattern, SpiderPattern, StageRun, TimedExercise } from '../today/today.types.ts';
import type { NoteGrade } from '../today/timing.types.ts';

/** The frets the index finger can start on: the 9th keeps the walk's highest note at the 12th. */
export const MIN_DRILL_FRET = 1;
export const MAX_DRILL_FRET = 9;

/** The highest fret a walk starts on: up the neck, the 8th, so the hand moves at least once; from the 9th the pinky is on the 12th already (see spiderWalk). */
export const maxFret = (pattern: SpiderPattern) => (pattern.upTheNeck ? MAX_DRILL_FRET - 1 : MAX_DRILL_FRET);

/**
 * The spider walk's picks as Drills plays them: the pattern the plainest that plays its notes
 * (see plainest), which is what the switches show; up the neck, from the 8th fret at most.
 */
export const playable = (spider: SpiderPicks): SpiderPicks => ({ ...spider, pattern: plainest(spider.pattern), fret: Math.min(spider.fret, maxFret(spider.pattern)) });

/** The keys Drills plays a scale in, as its Key list and the ladders list them: G first, Today's key, then the rest from C. */
export const DRILL_KEYS: Key[] = [G_MAJOR, ...KEYS.filter((key) => key.name !== G_MAJOR.name)];

/** A scale pattern's short name, as the Scale panel's choices and a ladder's tile have it: the stage's line says it whole (see SCALE_PATTERN_NAMES). */
export const SCALE_PATTERN_WORDS: Record<ScalePattern, string> = { straight: 'up and back', threes: 'threes', fours: 'fours', thirds: 'thirds' };

export const DEFAULT_PICKS: DrillPicks = {
  playing: 'spider',
  spider: { pattern: simplePattern('1234'), fret: SPIDER_FRET, notes: 'quarters', bpm: START_BPM },
  scale: { box: 1, pattern: 'straight', key: G_MAJOR, notes: TODAY_NOTES, bpm: START_BPM },
  ladder: true,
  fingers: true,
  advanced: false,
  orders: [],
};

/** Anything stored that can have fields. */
const isObject = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null;

/** A whole number from lo to hi, as stored, or the default. */
const wholeIn = (raw: unknown, lo: number, hi: number, fallback: number) => (Number.isInteger(raw) && Number(raw) >= lo && Number(raw) <= hi ? Number(raw) : fallback);

/** A note value, as stored, or the default: one the exercise is played in (see noteValuesFor). */
const noteValue = (raw: unknown, fallback: NoteValue, played: PlayedKind) => noteValuesFor(played).find((n) => n === raw) ?? fallback;

/**
 * The picks as stored, read back: any that aren't one of the choices are the default. The
 * spider's pattern is kept as a word (see keptPicks): a finger order alone, as kept before the
 * walk had patterns, is that order on one string. It's read as Drills plays it (see playable):
 * up the neck, from the 9th fret it starts on the 8th. The scale's key is kept as its name, and
 * its note value is one its pattern is played in: triplets kept with any pattern but threes are
 * the default.
 * Picks kept before Drills played scales have the spider walk's at the top level: they're the
 * spider walk's, nothing lost.
 */
export function sanitizePicks(raw: unknown): DrillPicks {
  const picks = isObject(raw) ? raw : {};
  const spider = isObject(picks.spider) ? picks.spider : picks;
  const scale = isObject(picks.scale) ? picks.scale : {};
  const { spider: spiderDefault, scale: scaleDefault } = DEFAULT_PICKS;
  const scalePattern = SCALE_PATTERNS.find((p) => p === scale.pattern) ?? scaleDefault.pattern;
  return {
    playing: picks.playing === 'scale' ? 'scale' : 'spider',
    spider: playable({
      pattern: readPattern(spider.pattern) ?? spiderDefault.pattern,
      fret: wholeIn(spider.fret, MIN_DRILL_FRET, MAX_DRILL_FRET, spiderDefault.fret),
      notes: noteValue(spider.notes, spiderDefault.notes, { kind: 'spider' }),
      bpm: wholeIn(spider.bpm, MIN_BPM, MAX_BPM, spiderDefault.bpm),
      ...readRepeats(spider.repeats),
    }),
    scale: {
      box: BOX_NUMBERS.find((b) => b === scale.box) ?? scaleDefault.box,
      pattern: scalePattern,
      key: KEYS.find((k) => k.name === scale.key) ?? scaleDefault.key,
      notes: noteValue(scale.notes, scaleDefault.notes, { kind: 'scale', pattern: scalePattern }),
      bpm: wholeIn(scale.bpm, MIN_BPM, MAX_BPM, scaleDefault.bpm),
      ...readRepeats(scale.repeats),
    },
    ladder: typeof picks.ladder === 'boolean' ? picks.ladder : DEFAULT_PICKS.ladder,
    fingers: typeof picks.fingers === 'boolean' ? picks.fingers : DEFAULT_PICKS.fingers,
    advanced: typeof picks.advanced === 'boolean' ? picks.advanced : DEFAULT_PICKS.advanced,
    orders: Array.isArray(picks.orders) ? [...new Set(picks.orders.filter(isFingerOrder))].filter((order) => !COMMON_ORDERS.includes(order)) : [],
  };
}

/** The picks as they're kept: the spider's pattern as a word (see patternCode), the scale's key as its name. */
export const keptPicks = (picks: DrillPicks) => ({
  ...picks,
  spider: { ...picks.spider, pattern: patternCode(picks.spider.pattern) },
  scale: { ...picks.scale, key: picks.scale.key.name },
});

/** A finger order as Drills writes it, a space between its fingers: "1 2 3 4". */
export const spaced = (order: FingerOrder) => [...order].join(' ');

/** What changes on a walk's way back, as the stage's line, a ladder's row and a run in the history mark it: each with the icon its switch has in the pattern editor. */
export const waysBack = ({ reverse, mirror }: SpiderPattern) => [
  ...(reverse ? [{ icon: 'reverse', name: 'Reversed', title: 'Reversed on the way back up' } as const] : []),
  ...(mirror ? [{ icon: 'mirror', name: 'Mirrored', title: 'Mirrored on the way back up' } as const] : []),
];

/**
 * Where the spider walk's tab stops once a run is over, by each note's grade: on the first note
 * that went wrong, a wrong note or one not heard; with none, the first that wasn't right and in
 * time; with none of those either, the first note.
 */
export function stopAt(grades: readonly NoteGrade[]): number {
  const wrong = grades.findIndex((grade) => grade === 'wrong' || grade === 'missed');
  return wrong >= 0 ? wrong : Math.max(0, grades.findIndex((grade) => !rightInTime(grade)));
}

/** A group's colour on the map once each of its notes is graded (`grades` by each note's place in the run): its worst note's; none till then. */
export function groupGrade(notes: RunNote[], grades: readonly (NoteGrade | '')[]): NoteGrade | '' {
  const each = notes.map((note) => grades[note.i] ?? '');
  return each.every((grade) => grade !== '') ? worstGrade(each as NoteGrade[]) : '';
}

/** The most notes This run writes on a line: the most a time across of the spider walk has, on one string, so no line's columns are narrower than the walk's. Half that on a phone. */
const LINE_NOTES = 24;

/** Items shared out in order over `parts` lists, the first lists one more where they don't share evenly. */
const shareOut = <T>(items: T[], parts: number): T[][] => {
  const [each, more] = [Math.floor(items.length / parts), items.length % parts];
  return Array.from({ length: parts }, (_, k) => items.slice(k * each + Math.min(k, more), (k + 1) * each + Math.min(k + 1, more)));
};

/**
 * A run's lines as This run writes it: a line a pass (the spider walk's time across the strings,
 * a scale's way up or down). A pass with more notes than a line holds (LINE_NOTES, half on a
 * phone) goes on over as many lines as it takes, its groups shared out evenly, the first lines one
 * more where they don't share evenly; on a phone, a pass of more than one group has two lines at
 * least. Each line after a pass's first is `on`.
 */
export function tabLines(run: StageRun, phone: boolean): TabLine[] {
  const most = phone ? LINE_NOTES / 2 : LINE_NOTES;
  const notes = (groups: RunGroup[]) => groups.reduce((sum, group) => sum + group.notes.length, 0);
  return run.passes.flatMap((pass) => {
    for (let lines = Math.min(pass.groups.length, phone ? 2 : 1); ; lines++) {
      const shared = shareOut(pass.groups, lines);
      if (lines >= pass.groups.length || shared.every((groups) => notes(groups) <= most)) return shared.map((groups, k) => ({ pass, on: k > 0, groups }));
    }
  });
}

/** Whether a ladder has been climbed: its rung moved off the start, or a run played there that counts towards a step. */
export const climbed = (rung: Rung) => rung.bpm !== START_BPM || rung.clean > 0 || rung.messy > 0;

/** Whether Drills plays an exercise: any scale, and the spider walk from a fret the index finger can start on (see maxFret). */
const isDrill = (exercise: TimedExercise | null): exercise is DrillExercise =>
  exercise?.kind === 'scale' || (exercise?.kind === 'spider' && exercise.fret >= MIN_DRILL_FRET && exercise.fret <= maxFret(exercise.pattern));

/** A number as a word that sorts as the number does. */
const sorted = (n: number) => String(n).padStart(2, '0');

/**
 * Where a ladder is listed: scales first, by box, then pattern, then key (G first, then the
 * rest from C), then note value; then spider walks, by finger order, then shape, then in place
 * before up the neck, then the way back, then fret, then note value.
 */
const listedAt = (exercise: DrillExercise) =>
  exercise.kind === 'scale'
    ? ['0', exercise.box, SCALE_PATTERNS.indexOf(exercise.pattern), sorted(DRILL_KEYS.findIndex((k) => k.name === exercise.key.name)), NOTE_VALUES.indexOf(exercise.notes)].join(' ')
    : [
        '1',
        exercise.pattern.order,
        exercise.pattern.strings.join(''),
        Number(exercise.pattern.upTheNeck),
        Number(exercise.pattern.reverse) + 2 * Number(exercise.pattern.mirror),
        sorted(exercise.fret),
        NOTE_VALUES.indexOf(exercise.notes),
      ].join(' ');

/** Whether Today climbs an exercise's ladder too, with these boxes learned (see Today.learned). */
const todays = (exercise: DrillExercise, learned: BoxNumber[]) =>
  exercise.notes === todayNotes(exercise) &&
  (exercise.kind === 'spider' ? exercise.fret === SPIDER_FRET && isTodays(exercise.pattern) : exercise.key.name === G_MAJOR.name && learned.includes(exercise.box));

/**
 * The ladders listed beside the stage: each one climbed, read back from its key, and the one
 * picked whether climbed or not, in a set order. Each is shown as its key has it (see plainest).
 * `learned`: the boxes learned, whose ladders in G major Today climbs too.
 */
export function ladderRows(rungs: Ladder, picked: DrillExercise, learned: BoxNumber[]): LadderRow[] {
  const pickedKey = ladderKey(picked);
  const others = Object.entries(rungs).flatMap(([key, rung]) => {
    const exercise = readLadderKey(key);
    return key !== pickedKey && isDrill(exercise) && climbed(rung) ? [exercise] : [];
  });
  const shown = picked.kind === 'spider' ? { ...picked, pattern: plainest(picked.pattern) } : picked;
  const exercises = [...others, shown].toSorted((a, b) => (listedAt(a) < listedAt(b) ? -1 : 1));
  return exercises.map((exercise) => {
    const key = ladderKey(exercise);
    return { exercise, rung: rungOf(rungs, key), current: key === pickedKey, today: todays(exercise, learned) };
  });
}
