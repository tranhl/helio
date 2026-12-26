import { expect, test } from 'vitest';
import { buildPlan, climb, finished, isClean, ladderKey, LENGTHS, notesFor, notesToAClick, noteValuesFor, PER_BEAT, planOf, readLadderKey, sanitizeLadder, sanitizeRecord, SPIDER_FRET, START_BPM, todayNotes } from './plan.ts';
import { SCALE_PATTERNS } from './exercises.ts';
import { simplePattern } from './exercises.ts';
import { G_MAJOR, KEYS } from '../learn/scale/scale.ts';
import { addDays } from './log/log.ts';
import type { NoteResult } from './timing.types.ts';
import type { BoxNumber, Key } from '../learn/scale/scale.types.ts';
import type { NoteValue, Rung, ScalePattern, SpiderPattern, SpiderShape } from './today.types.ts';

const NONE = { boxes: [] };

test('each length is filled exactly, a block of each kind at most', () => {
  for (const length of LENGTHS) {
    for (const learned of [NONE, { boxes: [1, 2] as const }]) {
      const plan = buildPlan('2026-12-07', length, { boxes: [...learned.boxes] });
      expect(plan.blocks.reduce((sum, b) => sum + b.minutes, 0), `${length} minutes`).toBe(length);
      const kinds = plan.blocks.map((b) => b.kind);
      expect(new Set(kinds).size).toBe(kinds.length);
      expect(kinds.slice(0, 2)).toEqual(['tune', 'spider']);
    }
  }
});

test('the scale comes in once a box is learned; until then the spider walk has its time', () => {
  const without = buildPlan('2026-12-07', 20, NONE);
  expect(without.blocks.map((b) => b.kind)).not.toContain('scale');
  expect(without.blocks.find((b) => b.kind === 'spider')?.minutes).toBe(9);
  const withBox = buildPlan('2026-12-07', 20, { boxes: [1] });
  expect(withBox.blocks.find((b) => b.kind === 'scale'), 'in G major; a threes day, so in triplets').toMatchObject({ box: 1, pattern: 'threes', key: G_MAJOR, notes: 'triplets', minutes: 5 });
  expect(buildPlan('2026-12-08', 20, { boxes: [1] }).blocks.find((b) => b.kind === 'scale'), 'the day after, in fours: in eighths').toMatchObject({ pattern: 'fours', notes: 'eighths' });
});

test('Today plays a scale in threes in triplets, a group of three to a click, and everything else in eighths; its threes climb the triplets ladder', () => {
  expect(SCALE_PATTERNS.map((pattern) => todayNotes({ kind: 'scale', pattern }))).toEqual(['eighths', 'triplets', 'eighths', 'eighths']);
  expect(todayNotes({ kind: 'spider' })).toBe('eighths');
  const days = Array.from({ length: 8 }, (_, i) => buildPlan(addDays('2026-12-07', i), 20, { boxes: [1, 2] }));
  const scales = days.flatMap((plan) => plan.blocks.filter((b) => b.kind === 'scale'));
  expect(scales.map((b) => `${b.pattern} ${b.notes}`).toSorted()).toEqual(['fours eighths', 'fours eighths', 'straight eighths', 'straight eighths', 'thirds eighths', 'thirds eighths', 'threes triplets', 'threes triplets']);
  expect(scales.filter((b) => b.pattern === 'threes').map(ladderKey).toSorted(), 'a ladder of its own, not the one in eighths').toEqual(['scale:1:threes/triplets', 'scale:2:threes/triplets']);
  expect(days.every((plan) => plan.blocks.find((b) => b.kind === 'spider' && b.notes === 'eighths')), 'the walk in eighths every day').toBe(true);
});

test('from day to day the patterns turn and the boxes learned take turns; the plan ends with rhythm every day', () => {
  const days = Array.from({ length: 8 }, (_, i) => buildPlan(addDays('2026-12-07', i), 20, { boxes: [1, 2] }));
  const spider = days.map((p) => p.blocks.find((b) => b.kind === 'spider'));
  expect(new Set(spider.map((b) => b?.kind === 'spider' && b.pattern.order)).size).toBe(3);
  expect(
    spider.every((b) => b?.kind === 'spider' && b.pattern.strings.join('') === '0000' && !b.pattern.reverse && !b.pattern.mirror),
    'each on one string, the same both ways',
  ).toBe(true);
  const scale = days.map((p) => p.blocks.find((b) => b.kind === 'scale')).map((b) => b?.kind === 'scale' && `${b.box} ${b.pattern}`);
  expect(new Set(scale).size).toBe(8); // two boxes × four patterns
  expect(days.map((p) => p.blocks.at(-1)?.kind)).toEqual(Array(8).fill('rhythm'));
});

test('the day kept carries how each block went; a new day starts afresh at the same length', () => {
  const kept = { day: '2026-12-07', length: 10, status: { tune: 'done', chords: 'skipped', spider: 'nope', lesson: 'done' }, counted: false };
  const record = sanitizeRecord(kept, '2026-12-07');
  expect(record, 'a status or a block not known is dropped').toEqual({ day: '2026-12-07', length: 10, status: { tune: 'done', chords: 'skipped' }, counted: false });
  const plan = planOf(record, NONE);
  expect(plan.blocks.map((b) => b.status)).toEqual(['done', 'todo', 'skipped', 'todo']);
  expect(finished(plan)).toBe(false);
  expect(finished(planOf({ ...record, status: { tune: 'done', spider: 'done', chords: 'skipped', rhythm: 'done' } }, NONE))).toBe(true);
  expect(finished(planOf({ ...record, status: { tune: 'skipped', spider: 'skipped', chords: 'skipped', rhythm: 'skipped' } }, NONE))).toBe(false);
  expect(sanitizeRecord(kept, '2026-12-08')).toEqual({ day: '2026-12-08', length: 10, status: {}, counted: false });
  expect(sanitizeRecord(null, '2026-12-08').length).toBe(20);
});

test('the tempo ladder climbs a step after two clean runs in a row, and drops a step after two messy ones in a row', () => {
  const start: Rung = { bpm: START_BPM, clean: 0, messy: 0 };
  /** The rung after these runs, each clean or not. */
  const after = (rung: Rung, ...runs: boolean[]) => runs.reduce((at, clean) => climb(at, clean), rung);
  expect(after(start, true)).toEqual({ bpm: 60, clean: 1, messy: 0 });
  expect(after(start, true, true)).toEqual({ bpm: 64, clean: 0, messy: 0 });
  expect(after(start, false), 'one messy run leaves the tempo').toEqual({ bpm: 60, clean: 0, messy: 1 });
  expect(after(start, false, false), 'the second drops it').toEqual({ bpm: 56, clean: 0, messy: 0 });
  expect(after(start, true, false), 'a messy run ends the clean ones').toEqual({ bpm: 60, clean: 0, messy: 1 });
  expect(after(start, false, true), 'and a clean run the messy ones').toEqual({ bpm: 60, clean: 1, messy: 0 });
  expect(after(start, true, false, true, false, true, false), 'taking turns, they leave the tempo').toEqual({ bpm: 60, clean: 0, messy: 1 });
  expect(after(start, true, true, false, false), 'up a step, then back').toEqual(start);
  expect(after({ bpm: 40, clean: 0, messy: 1 }, false), 'the bottom').toEqual({ bpm: 40, clean: 0, messy: 0 });
  expect(after({ bpm: 160, clean: 1, messy: 0 }, true), 'the top').toEqual({ bpm: 160, clean: 0, messy: 0 });
  expect(
    sanitizeLadder({
      'spider:1234': { bpm: 72, clean: 1 }, // saved before messy runs were counted
      'spider:1324': { bpm: 88, clean: 0, messy: 1 },
      'spider:1423': { bpm: 80, clean: 0, messy: -1 },
      bad: { bpm: 'fast' },
      'scale:1:threes': { bpm: 500, clean: 0 },
    }),
  ).toEqual({ 'spider:1234': { bpm: 72, clean: 1, messy: 0 }, 'spider:1324': { bpm: 88, clean: 0, messy: 1 } });
});

test('each spider pattern climbs its own rung, and so does each fret and note value but the usual ones; each box in each pattern too', () => {
  const across = (strings: SpiderShape, way: Partial<SpiderPattern> = {}): SpiderPattern => ({ ...simplePattern('1234'), strings, ...way });
  const keys = [
    ladderKey({ kind: 'spider', pattern: simplePattern('1324'), fret: SPIDER_FRET, notes: 'eighths' }),
    ladderKey({ kind: 'spider', pattern: simplePattern('1423'), fret: SPIDER_FRET, notes: 'eighths' }),
    ladderKey({ kind: 'spider', pattern: simplePattern('1324'), fret: 1, notes: 'eighths' }),
    ladderKey({ kind: 'spider', pattern: simplePattern('1324'), fret: 9, notes: 'eighths' }),
    ladderKey({ kind: 'spider', pattern: simplePattern('1324'), fret: SPIDER_FRET, notes: 'quarters' }),
    ladderKey({ kind: 'spider', pattern: simplePattern('1324'), fret: 9, notes: 'sixteenths' }),
    ladderKey({ kind: 'spider', pattern: simplePattern('4321'), fret: SPIDER_FRET, notes: 'eighths' }),
    ladderKey({ kind: 'spider', pattern: across([0, 1, 0, 1]), fret: SPIDER_FRET, notes: 'eighths' }),
    ladderKey({ kind: 'spider', pattern: across([0, 1, 0, 1], { reverse: true }), fret: SPIDER_FRET, notes: 'eighths' }),
    ladderKey({ kind: 'spider', pattern: across([0, 1, 0, 1], { mirror: true }), fret: SPIDER_FRET, notes: 'eighths' }),
    ladderKey({ kind: 'spider', pattern: across([0, 1, 0, 1], { reverse: true, mirror: true }), fret: 7, notes: 'quarters' }),
    ladderKey({ kind: 'spider', pattern: across([0, 1, 2, 3]), fret: SPIDER_FRET, notes: 'eighths' }),
    ladderKey({ kind: 'scale', box: 2, pattern: 'threes', key: G_MAJOR, notes: 'eighths' }),
    ladderKey({ kind: 'scale', box: 2, pattern: 'thirds', key: G_MAJOR, notes: 'eighths' }),
  ];
  expect(new Set(keys).size).toBe(keys.length);
  expect(keys.slice(0, 6), 'one string, the same both ways, in the three orders there were: the keys kept before patterns').toEqual([
    'spider:1324',
    'spider:1423',
    'spider:1324@1',
    'spider:1324@9',
    'spider:1324/quarters',
    'spider:1324@9/sixteenths',
  ]);
  expect(keys.slice(6, 11)).toEqual(['spider:4321', 'spider:1234.0101', 'spider:1234.0101r', 'spider:1234.0101m', 'spider:1234.0101rm@7/quarters']);

  // On one string, mirroring plays what reversing does, and both play the walk as it goes down: the same ladder.
  const one = (way: Partial<SpiderPattern>) => ladderKey({ kind: 'spider', pattern: { ...simplePattern('1324'), ...way }, fret: SPIDER_FRET, notes: 'eighths' });
  expect(one({ mirror: true })).toBe(one({ reverse: true }));
  expect(one({ reverse: true, mirror: true }), "Today's").toBe('spider:1324');

  // Up the neck, a ladder of its own for each pattern, fret and note value; on one string, mirrored is reversed there too, and both are neither.
  const up = (fret: number, way: Partial<SpiderPattern> = {}) => ladderKey({ kind: 'spider', pattern: { ...simplePattern('1324'), ...way, upTheNeck: true }, fret, notes: 'eighths' });
  expect([up(SPIDER_FRET), up(1), up(SPIDER_FRET, { reverse: true }), ladderKey({ kind: 'spider', pattern: across([0, 1, 0, 1], { upTheNeck: true }), fret: 8, notes: 'quarters' })]).toEqual([
    'spider:1324u',
    'spider:1324u@1',
    'spider:1324ru',
    'spider:1234.0101u@8/quarters',
  ]);
  expect(up(SPIDER_FRET, { mirror: true })).toBe('spider:1324ru');
  expect(up(SPIDER_FRET, { reverse: true, mirror: true })).toBe('spider:1324u');
});

test('each box in each pattern climbs its own rung, and so does each key but G major and each note value but eighths; in G major in eighths, the key Today has always kept', () => {
  const key = (name: string): Key => KEYS.find((k) => k.name === name)!;
  const scale = (box: BoxNumber, pattern: ScalePattern, inKey: Key, notes: NoteValue) => ladderKey({ kind: 'scale', box, pattern, key: inKey, notes });
  expect(scale(2, 'thirds', G_MAJOR, 'eighths'), "Today's, as kept before a scale had a key or a note value").toBe('scale:2:thirds');
  expect(scale(2, 'thirds', key('G'), 'eighths'), 'G major by its name').toBe('scale:2:thirds');
  expect(scale(2, 'thirds', key('B♭'), 'eighths'), 'another key').toBe('scale:2:thirds@B♭');
  expect(scale(2, 'thirds', G_MAJOR, 'sixteenths'), 'another note value').toBe('scale:2:thirds/sixteenths');
  expect(scale(5, 'straight', key('F♯'), 'quarters'), 'both: the key, then the note value').toBe('scale:5:straight@F♯/quarters');
  const keys = KEYS.flatMap((inKey) => (['quarters', 'eighths', 'sixteenths'] as const).map((notes) => scale(1, 'fours', inKey, notes)));
  expect(new Set(keys).size, 'twelve keys, three note values: a rung each').toBe(36);
});

test('a ladder key is read back as the exercise it was written for; a key it never writes is not', () => {
  const kept = [
    'spider:1234',
    'spider:1324',
    'spider:1423@1',
    'spider:1234/quarters',
    'spider:1324@8/sixteenths',
    'spider:4321r@9',
    'spider:2413.0202m/quarters',
    'spider:1234.0123rm',
    'spider:1234u',
    'spider:1324.0101rmu@1/sixteenths',
    'scale:1:straight',
    'scale:5:thirds',
    'scale:2:threes@B♭',
    'scale:3:fours/sixteenths',
    'scale:4:thirds@F♯/quarters',
    'scale:1:straight@C',
    'scale:1:threes/triplets',
    'scale:5:threes@B♭/triplets',
  ];
  for (const key of kept) {
    const exercise = readLadderKey(key);
    expect(exercise, key).not.toBeNull();
    expect(exercise && ladderKey(exercise), key).toBe(key);
  }
  expect(readLadderKey('spider:1324@8/sixteenths')).toEqual({ kind: 'spider', pattern: simplePattern('1324'), fret: 8, notes: 'sixteenths' });
  expect(readLadderKey('spider:1234.0101r')).toEqual({
    kind: 'spider',
    pattern: { order: '1234', strings: [0, 1, 0, 1], reverse: true, mirror: false, upTheNeck: false },
    fret: 5,
    notes: 'eighths',
  });
  expect(readLadderKey('spider:1234ru@8')).toEqual({ kind: 'spider', pattern: { ...simplePattern('1234'), reverse: true, upTheNeck: true }, fret: 8, notes: 'eighths' });
  expect(readLadderKey('scale:5:thirds'), "Today's: G major, eighths").toEqual({ kind: 'scale', box: 5, pattern: 'thirds', key: G_MAJOR, notes: 'eighths' });
  expect(readLadderKey('scale:4:thirds@F♯/quarters')).toEqual({ kind: 'scale', box: 4, pattern: 'thirds', key: { name: 'F♯', pc: 6 }, notes: 'quarters' });
  const unread = [
    'spider:1234@5',
    'spider:1234/eighths',
    'spider:1234@07',
    'spider:1234m',
    'spider:1234.0000',
    'spider:1234mu',
    'spider:1234ur',
    'spider:1234c0', // kept by a version of the walk never committed
    'spider:1324.0101c4@1/sixteenths',
    'spider:1123',
    'spider:1234/halves',
    'spider:1234/triplets', // triplets are a scale in threes' alone
    'scale:2:fours/triplets',
    'scale:2:thirds@C/triplets',
    'scale:6:threes',
    'scale:1:fives',
    'scale:1:straight@G',
    'scale:1:straight/eighths',
    'scale:1:straight@Bb',
    'scale:1:straight@H',
    'scale:1:straight@B♭/halves',
    'scale:1:straight/quarters@B♭',
    'bad',
  ];
  for (const key of unread) expect(readLadderKey(key), key).toBeNull();
});

test('triplets, three notes to a click, are a scale in threes’ alone; out of threes a scale in triplets goes back to eighths', () => {
  expect(PER_BEAT.triplets).toBe(3);
  expect(noteValuesFor({ kind: 'scale', pattern: 'threes' })).toEqual(['quarters', 'eighths', 'triplets', 'sixteenths']);
  for (const pattern of SCALE_PATTERNS.filter((p) => p !== 'threes')) {
    expect(noteValuesFor({ kind: 'scale', pattern }), pattern).toEqual(['quarters', 'eighths', 'sixteenths']);
    expect(notesFor({ kind: 'scale', pattern }, 'triplets'), pattern).toBe('eighths');
    expect(notesFor({ kind: 'scale', pattern }, 'sixteenths'), `${pattern}: any other value is kept`).toBe('sixteenths');
  }
  expect(noteValuesFor({ kind: 'spider' })).toEqual(['quarters', 'eighths', 'sixteenths']);
  expect(notesFor({ kind: 'scale', pattern: 'threes' }, 'triplets')).toBe('triplets');
});

test('a line tells the player how many notes go to each click, in the note value the run is played in', () => {
  expect(notesToAClick('quarters')).toBe('a note on each click');
  expect(notesToAClick('eighths')).toBe('two notes to each click');
  expect(notesToAClick('triplets')).toBe('three notes to each click');
  expect(notesToAClick('sixteenths')).toBe('four notes to each click');
});

test('a run is clean with nine notes in ten right and within 60 ms of the click', () => {
  const note = { string: 0, fret: 5, midi: 45, at: 0 };
  const played = (offset: number, midi = 45): NoteResult => ({ note, heard: { at: offset, midi, level: 0.1, lag: 0.1 } });
  const run = (bad: NoteResult) => [...Array(9).fill(played(0.02)), bad];
  expect(isClean(run(played(0.08)))).toBe(true); // one late
  expect(isClean([...run(played(0.08)).slice(1), played(0, 47)])).toBe(false); // one late and one wrong
  expect(isClean([...run(played(0.02)).slice(2), { note, heard: null }, { note, heard: null }])).toBe(false); // two missed
  expect(isClean([])).toBe(false);
});
