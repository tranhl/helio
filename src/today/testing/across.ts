/**
 * Note timing across strings, shared by the timing.across.*, timing.held.* and timing.wrong.*
 * test files. Vitest runs files side by side and a file's tests one after the other, so the work
 * is cut into files of about half a minute: a way of playing with one way back up, in each.
 */
import { expect, test } from 'vitest';
import { planRun } from '../timing.ts';
import { onOneString, shapeName, SHAPES, spiderWalk } from '../exercises.ts';
import { time } from './run.ts';
import type { Playing } from './run.types.ts';
import type { SpiderPattern } from '../today.types.ts';

/** The ways back up the pattern editor offers. */
const WAYS = {
  plain: { reverse: false, mirror: false },
  reversed: { reverse: true, mirror: false },
  mirrored: { reverse: false, mirror: true },
  'reversed and mirrored': { reverse: true, mirror: true },
} satisfies Record<string, Pick<SpiderPattern, 'reverse' | 'mirror'>>;

/** The spider walk across strings with one way back: each shape the pattern editor offers (see SHAPES). */
const acrossBy = (way: keyof typeof WAYS): SpiderPattern[] =>
  SHAPES.filter(({ strings }) => !onOneString(strings)).map(({ strings }) => ({ order: '1234', strings, ...WAYS[way], upTheNeck: false }));

/** The walk across strings in every shape, with every way back. */
const ACROSS: SpiderPattern[] = (Object.keys(WAYS) as (keyof typeof WAYS)[]).flatMap(acrossBy);

const across = ({ strings, reverse, mirror }: SpiderPattern) => `${shapeName(strings)}${reverse ? ', reversed' : ''}${mirror ? ', mirrored' : ''}`;

/**
 * Across strings each note rings on under the next: for 0.3 s, as in 'each string ringing on'; or
 * with the fingers kept down, as players are told, till its string is picked again (4 s is longer
 * than a note lasts).
 */
const ACROSS_SCENARIOS = { 'each note ringing on': { ring: 0.3 }, 'fingers kept down': { ring: 4 } } satisfies Record<string, Playing>;

/** How many times each shape's run goes down and back (see spiderWalk): the more strings a group spans, the more. */
const LAPS: Record<string, number> = { 'Two strings': 1, 'Skip a string': 2, Diagonal: 3 };

/**
 * Up to three notes in sixteenths may be missed each time a run goes down and back, one in eighths
 * as on one string. A note picked just after a higher string brings little to the pick's band (1.5
 * to 6 kHz, see locateOnset) over that string still ringing there; starting as a note a step or
 * less away on its own string stops, or as the same note still ringing, it brings too little
 * that's new to count without it. Once, at 120 bpm on two strings, an E3 is heard an octave low:
 * the B3 ringing on cancels its 3rd and 6th harmonics, and beats with the A♯2 just picked at E2's
 * 3rd. The times down and back after the first miss more than it: on the diagonal in sixteenths at
 * 120 bpm, the fingers kept down, reversed, nine of its 72 notes, which leaves a run short of clean
 * (see isClean). Played well there, a run can step down.
 */
const ACROSS_MISSES: Record<number, number> = { 2: 1, 4: 3 };

/**
 * With the fingers kept down on a string skipped, reversed, four notes ring at once; in the half
 * second between notes at 60 bpm, their beating can pass for a pick. At most one extra each time
 * down and back, two with the fingers kept down.
 */
const ACROSS_EXTRAS: Record<keyof typeof ACROSS_SCENARIOS, number> = { 'each note ringing on': 1, 'fingers kept down': 2 };

/** The test of the walk across strings in every shape with one way back, played one way, in eighths and sixteenths at 60 to 120 bpm. */
export function testAcross(scenario: keyof typeof ACROSS_SCENARIOS, way: keyof typeof WAYS) {
  test(`the spider walk across strings, ${way}, is timed to within 3 ms and heard right, eighths and sixteenths at 60 to 120 bpm: ${scenario}`, { timeout: 300_000 }, () => {
    const rows: string[] = [];
    for (const pattern of acrossBy(way)) {
      const laps = LAPS[shapeName(pattern.strings) ?? ''];
      for (const perBeat of [2, 4]) {
        for (const bpm of [60, 80, 100, 120]) {
          const run = `${scenario}: ${across(pattern)}, ${bpm} bpm ×${perBeat}`;
          const s = time(planRun(spiderWalk(1, pattern), { bpm, perBeat }), ACROSS_SCENARIOS[scenario]);
          rows.push(`${run}: right ${s.right}/${s.notes}, error ${s.medianError} ms, extras ${s.extras} ${s.misses.join('; ')}`);
          expect(s.notes - s.right, `${run}: notes not heard right`).toBeLessThanOrEqual(ACROSS_MISSES[perBeat] * laps);
          expect(s.medianError, `${run}: median timing error, ms`).toBeLessThan(3);
          expect(s.extras, `${run}: notes heard that weren't played`).toBeLessThanOrEqual(ACROSS_EXTRAS[scenario] * laps);
        }
      }
    }
    console.info(rows.join('\n'));
  });
}

/**
 * The test of a wrong note in every walk across strings, a fret up or a fret down. A note's pitch
 * is what rose as it began (see risenNote), and a note ringing on only fades: so no note ringing,
 * its own octave below included, makes a wrong note heard as the one planned.
 */
export function testWrongAcross(shift: 1 | -1) {
  const where = shift > 0 ? 'up' : 'down';
  test(`a wrong note picked over right ones ringing on is heard wrong: every other pair of a walk across strings a fret ${where}, the fingers kept down`, { timeout: 300_000 }, () => {
    for (const pattern of ACROSS) {
      for (const [bpm, perBeat] of [[80, 2], [120, 4]] as const) {
        const plan = planRun(spiderWalk(1, pattern), { bpm, perBeat });
        // Two wrong, two right: each wrong note is picked over right ones ringing (on a diagonal, its octave below).
        const offBy = plan.notes.map((_, i) => (Math.floor(i / 2) % 2 ? shift : 0));
        const { results } = time(plan, { ...ACROSS_SCENARIOS['fingers kept down'], offBy });
        const passed = results.flatMap(({ note, heard }, i) => (offBy[i] && heard?.midi === note.midi ? [i] : []));
        expect(passed, `${across(pattern)}, a fret ${where}, ${bpm} bpm ×${perBeat}: notes played a fret out, heard as planned`).toEqual([]);
      }
    }
  });
}
