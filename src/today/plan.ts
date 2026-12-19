/**
 * The day's plan, built from what the player has learned: tune, the spider walk, a scale box
 * once one is learned, chords, and rhythm. The patterns and boxes change from day to day. The
 * spider walk and the scale climb a tempo ladder: two clean runs in a row raise the tempo, and
 * two messy ones in a row bring it back down.
 */
import { daysBetween } from './log/log.ts';
import { gradeNote, rightInTime } from './timing.ts';
import { BOX_NUMBERS, G_MAJOR, KEYS } from '../learn/scale/scale.ts';
import { patternCode, plainest, readPattern, SCALE_PATTERNS, simplePattern, SIMPLE_ORDERS } from './exercises.ts';
import type { Block, BlockStatus, DayPlan, DayRecord, ExerciseKind, Ladder, Learned, Length, NoteValue, PlayedKind, Rung, RunVerdict, TimedExercise } from './today.types.ts';
import type { DayKey } from './log/log.types.ts';
import type { NoteGrade, NoteResult } from './timing.types.ts';

export const LENGTHS: Length[] = [10, 20, 30];

/** Each kind's minutes, for each length. */
const MINUTES: Record<Length, { tune: number; spider: number; scale: number; chords: number; rhythm: number }> = {
  10: { tune: 1, spider: 2, scale: 2, chords: 3, rhythm: 2 },
  20: { tune: 1, spider: 4, scale: 5, chords: 5, rhythm: 5 },
  30: { tune: 2, spider: 6, scale: 8, chords: 7, rhythm: 7 },
};

/** The fret the spider walk's index finger starts on: far enough up that the stretch is easy. */
export const SPIDER_FRET = 5;

/** The tempo ladder: where it starts, its limits and step, and the runs in a row that climb it, clean, or drop it, messy. */
export const START_BPM = 60;
export const MIN_BPM = 40;
export const MAX_BPM = 160;
export const BPM_STEP = 4;
export const CLEAN_TO_CLIMB = 2;
export const MESSY_TO_DROP = 2;
/** Notes to each click, for each note value. */
export const PER_BEAT: Record<NoteValue, number> = { quarters: 1, eighths: 2, triplets: 3, sixteenths: 4 };
/** Every note value, by its notes to a click. An exercise isn't played in each of them: see noteValuesFor. */
export const NOTE_VALUES: NoteValue[] = ['quarters', 'eighths', 'triplets', 'sixteenths'];
/** Today's exercises are played in eighths, all but a scale in threes (see todayNotes). */
export const TODAY_NOTES: NoteValue = 'eighths';
/**
 * The note values an exercise is played in. Triplets are for a scale in threes alone: three notes
 * to a click put each of its groups of three on a click, which no other value does (in eighths 8
 * of box 1's 15 groups up start on one, in sixteenths 4). Any other exercise in triplets would
 * fall off the click the same way.
 */
export const noteValuesFor = (played: PlayedKind): NoteValue[] => NOTE_VALUES.filter((notes) => notes !== 'triplets' || (played.kind === 'scale' && played.pattern === 'threes'));
/** A note value as an exercise is played in it: itself, or TODAY_NOTES where the exercise isn't played in it (triplets, once the scale has left threes). */
export const notesFor = (played: PlayedKind, notes: NoteValue): NoteValue => (noteValuesFor(played).includes(notes) ? notes : TODAY_NOTES);
/** The note value Today plays an exercise in: TODAY_NOTES, and triplets for a scale in threes, a group of three to a click. */
export const todayNotes = (played: PlayedKind): NoteValue => (played.kind === 'scale' && played.pattern === 'threes' ? 'triplets' : TODAY_NOTES);
/** A note value as a control or a line names it: "Eighths". */
export const notesName = (notes: NoteValue) => notes[0].toUpperCase() + notes.slice(1);
const TO_A_CLICK = ['a note on', 'two notes to', 'three notes to', 'four notes to'];
/** How many notes a note value puts to a click, as a line tells the player: "three notes to each click". */
export const notesToAClick = (notes: NoteValue) => `${TO_A_CLICK[PER_BEAT[notes] - 1]} each click`;
/** The share of a run's notes played right, and within 60 ms of the click, for it to be clean. */
export const CLEAN_SHARE = 0.9;

const EPOCH = '2026-01-04'; // a Sunday: days are counted from it to turn the patterns

/** The plan for a day, its blocks all still to do. */
export function buildPlan(day: DayKey, length: Length, learned: Learned): DayPlan {
  const n = Math.abs(daysBetween(EPOCH, day));
  const minutes = MINUTES[length];
  const boxes = learned.boxes;
  const blocks: Block[] = [
    { kind: 'tune', minutes: minutes.tune, status: 'todo' },
    {
      kind: 'spider',
      pattern: simplePattern(SIMPLE_ORDERS[n % SIMPLE_ORDERS.length]),
      fret: SPIDER_FRET,
      notes: TODAY_NOTES,
      minutes: minutes.spider + (boxes.length ? 0 : minutes.scale),
      status: 'todo',
    },
  ];
  if (boxes.length) {
    const pattern = SCALE_PATTERNS[Math.floor(n / boxes.length) % SCALE_PATTERNS.length];
    blocks.push({ kind: 'scale', box: boxes[n % boxes.length], pattern, key: G_MAJOR, notes: todayNotes({ kind: 'scale', pattern }), minutes: minutes.scale, status: 'todo' });
  }
  blocks.push({ kind: 'chords', minutes: minutes.chords, status: 'todo' });
  blocks.push({ kind: 'rhythm', minutes: minutes.rhythm, status: 'todo' });
  return { day, length, blocks };
}

/** The day's plan, each block as it went. */
export function planOf(record: DayRecord, learned: Learned): DayPlan {
  const plan = buildPlan(record.day, record.length, learned);
  return { ...plan, blocks: plan.blocks.map((block) => ({ ...block, status: record.status[block.kind] ?? 'todo' })) };
}

/** Whether every block is done or skipped, with at least one done. */
export const finished = (plan: DayPlan) => plan.blocks.every((b) => b.status !== 'todo') && plan.blocks.some((b) => b.status === 'done');

/** The day as kept, read back; a day gone by starts the new one afresh, at the same length. */
export function sanitizeRecord(raw: unknown, today: DayKey): DayRecord {
  const record = typeof raw === 'object' && raw !== null ? (raw as Record<string, unknown>) : {};
  const length = LENGTHS.find((l) => l === record.length) ?? 20;
  if (record.day !== today) return { day: today, length, status: {}, counted: false };
  const status: DayRecord['status'] = {};
  const saved = typeof record.status === 'object' && record.status !== null ? (record.status as Record<string, unknown>) : {};
  const KINDS: ExerciseKind[] = ['tune', 'spider', 'scale', 'chords', 'rhythm'];
  const STATUSES: BlockStatus[] = ['todo', 'done', 'skipped'];
  for (const kind of KINDS) {
    const value = STATUSES.find((s) => s === saved[kind]);
    if (value) status[kind] = value;
  }
  return { day: today, length, status, counted: record.counted === true };
}

/** A ladder key's ending for a note value: none for TODAY_NOTES. */
const notesPart = (notes: NoteValue) => (notes === TODAY_NOTES ? '' : `/${notes}`);

/**
 * The key an exercise's rung is kept under: each spider pattern, and each box in each pattern,
 * climbs on its own; so does the spider walk from any fret but SPIDER_FRET, the stretch there
 * being harder or easier, the scale in any key but G major, and either in any note value but
 * TODAY_NOTES. Two patterns that play the same notes share a key (see plainest). On one string,
 * the same both ways, it's the order alone, as it was before the walk had patterns: spider:1324
 * is Today's, spider:1234.0101rm@7/quarters not. A scale in G major in TODAY_NOTES is keyed as
 * it was before it could be played in another, which Today and Drills share: scale:2:thirds is
 * Today's, scale:2:thirds@B♭/sixteenths not. In threes Today plays triplets (see todayNotes), so
 * its key there is scale:2:threes/triplets, and scale:2:threes is Drills' alone.
 */
export const ladderKey = (exercise: TimedExercise) =>
  exercise.kind === 'spider'
    ? `spider:${patternCode(plainest(exercise.pattern))}${exercise.fret === SPIDER_FRET ? '' : `@${exercise.fret}`}${notesPart(exercise.notes)}`
    : `scale:${exercise.box}:${exercise.pattern}${exercise.key.name === G_MAJOR.name ? '' : `@${exercise.key.name}`}${notesPart(exercise.notes)}`;

/** The exercise whose rung a key keeps (see ladderKey); null for a key ladderKey doesn't write. */
export function readLadderKey(key: string): TimedExercise | null {
  const [, code, fret, notes = TODAY_NOTES] = /^spider:([^@/]+)(?:@(\d+))?(?:\/(\w+))?$/.exec(key) ?? [];
  const [, box, scale, name = G_MAJOR.name, scaleNotes = TODAY_NOTES] = /^scale:(\d):(\w+)(?:@([^/]+))?(?:\/(\w+))?$/.exec(key) ?? [];
  const exact = (exercise: TimedExercise) => (ladderKey(exercise) === key ? exercise : null);
  const pattern = readPattern(code);
  const value = noteValuesFor({ kind: 'spider' }).find((n) => n === notes);
  if (pattern && value) return exact({ kind: 'spider', pattern, fret: fret ? Number(fret) : SPIDER_FRET, notes: value });
  const number = BOX_NUMBERS.find((b) => String(b) === box);
  const way = SCALE_PATTERNS.find((p) => p === scale);
  const inKey = KEYS.find((k) => k.name === name);
  const scaleValue = way && noteValuesFor({ kind: 'scale', pattern: way }).find((n) => n === scaleNotes);
  return number && way && inKey && scaleValue ? exact({ kind: 'scale', box: number, pattern: way, key: inKey, notes: scaleValue }) : null;
}

export const rungOf = (ladder: Ladder, key: string): Rung => ladder[key] ?? { bpm: START_BPM, clean: 0, messy: 0 };

/**
 * The rung after a run: up a step after CLEAN_TO_CLIMB clean runs in a row, down a step after
 * MESSY_TO_DROP messy ones in a row. A run of one kind starts the other's count over, so clean and
 * messy runs taking turns leave the tempo where it is.
 */
export function climb(rung: Rung, clean: boolean): Rung {
  if (clean) {
    if (rung.clean + 1 < CLEAN_TO_CLIMB) return { bpm: rung.bpm, clean: rung.clean + 1, messy: 0 };
    return { bpm: Math.min(MAX_BPM, rung.bpm + BPM_STEP), clean: 0, messy: 0 };
  }
  if (rung.messy + 1 < MESSY_TO_DROP) return { bpm: rung.bpm, clean: 0, messy: rung.messy + 1 };
  return { bpm: Math.max(MIN_BPM, rung.bpm - BPM_STEP), clean: 0, messy: 0 };
}

/**
 * How a run went, from its notes' grades (see gradeNote): its notes, those played right and
 * within 60 ms of the click, and whether that's CLEAN_SHARE of them, which makes it clean. A run
 * as it's played (judgeRun) and as it's saved (see runSummary) are both judged by this.
 */
export function judgeGrades(grades: NoteGrade[]): Omit<RunVerdict, 'step'> {
  const good = grades.filter(rightInTime).length;
  return { notes: grades.length, good, clean: grades.length > 0 && good >= CLEAN_SHARE * grades.length };
}

/** The notes of a run played right and within 60 ms of the click. */
export const goodNotes = (results: NoteResult[]) => judgeGrades(results.map(gradeNote)).good;

export const isClean = (results: NoteResult[]) => judgeGrades(results.map(gradeNote)).clean;

/** How a run went, before any step of the ladder. */
export const judgeRun = (results: NoteResult[]): RunVerdict => ({ ...judgeGrades(results.map(gradeNote)), step: null });

/** A tempo set by hand, kept to the ladder's range. */
export const clampBpm = (bpm: number) => Math.max(MIN_BPM, Math.min(MAX_BPM, bpm));

const isCount = (value: unknown): value is number => Number.isInteger(value) && Number(value) >= 0;

/** The ladder as stored, read back: rungs that aren't are dropped. One saved before messy runs were counted has none. */
export function sanitizeLadder(raw: unknown): Ladder {
  const ladder: Ladder = {};
  if (typeof raw !== 'object' || raw === null) return ladder;
  for (const [key, rung] of Object.entries(raw)) {
    if (typeof rung !== 'object' || rung === null) continue;
    const { bpm, clean, messy = 0 } = rung as Record<string, unknown>;
    if (typeof bpm === 'number' && bpm >= MIN_BPM && bpm <= MAX_BPM && isCount(clean) && isCount(messy)) ladder[key] = { bpm, clean, messy };
  }
  return ladder;
}
