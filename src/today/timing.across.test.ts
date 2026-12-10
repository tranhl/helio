import { expect, test } from 'vitest';
import { planRun } from './timing.ts';
import { onOneString, shapeName, SHAPES, spiderWalk } from './exercises.ts';
import { time } from './testing/run.ts';
import type { Playing } from './testing/run.types.ts';
import type { SpiderPattern } from './today.types.ts';

// Note timing across strings, in a file of its own so it runs beside timing.test.ts.

/** The spider walk across strings: each shape the pattern editor offers (see SHAPES), with each way back. */
const ACROSS: SpiderPattern[] = SHAPES.filter(({ strings }) => !onOneString(strings)).flatMap(({ strings }) =>
  [false, true].flatMap((reverse) => [false, true].map((mirror): SpiderPattern => ({ order: '1234', strings, reverse, mirror }))),
);

const across = ({ strings, reverse, mirror }: SpiderPattern) => `${shapeName(strings)}${reverse ? ', reversed' : ''}${mirror ? ', mirrored' : ''}`;

/**
 * Across strings each note rings on under the next: for 0.3 s, as in 'each string ringing on'; or
 * with the fingers kept down, as players are told, till its string is picked again (4 s is longer
 * than a note lasts).
 */
const ACROSS_SCENARIOS: Record<string, Playing> = { 'each note ringing on': { ring: 0.3 }, 'fingers kept down': { ring: 4 } };

/**
 * Up to three notes of a run in sixteenths may be missed, one in eighths as on one string. A note
 * picked just after a higher string brings little to the pick's band (1.5 to 6 kHz, see
 * locateOnset) over that string still ringing there; starting as a note a step or less away on its
 * own string stops, or as the same note still ringing, it brings too little that's new to count
 * without it. Once, at 120 bpm on two strings, an E3 is heard an octave low: the B3 ringing on
 * cancels its 3rd and 6th harmonics, and beats with the A♯2 just picked at E2's 3rd. Three missed
 * of the diagonal's 20 notes leaves a run short of clean (see isClean).
 */
const ACROSS_MISSES: Record<number, number> = { 2: 1, 4: 3 };

/**
 * With the fingers kept down on a string skipped, mirrored, four notes ring at once; in the half
 * second between notes at 60 bpm, their beating can pass for a pick.
 */
const ACROSS_EXTRAS: Record<string, number> = { 'each note ringing on': 1, 'fingers kept down': 2 };

for (const [scenario, playing] of Object.entries(ACROSS_SCENARIOS)) {
  test(`the spider walk across strings is timed to within 10 ms and heard right, eighths and sixteenths at 60 to 120 bpm: ${scenario}`, { timeout: 300_000 }, () => {
    const rows: string[] = [];
    for (const pattern of ACROSS) {
      for (const perBeat of [2, 4]) {
        for (const bpm of [60, 80, 100, 120]) {
          const run = `${scenario}: ${across(pattern)}, ${bpm} bpm ×${perBeat}`;
          const s = time(planRun(spiderWalk(1, pattern), { bpm, perBeat }), playing);
          rows.push(`${run}: right ${s.right}/${s.notes}, error ${s.medianError} ms, extras ${s.extras} ${s.misses.join('; ')}`);
          expect(s.notes - s.right, `${run}: notes not heard right`).toBeLessThanOrEqual(ACROSS_MISSES[perBeat]);
          expect(s.medianError, `${run}: median timing error, ms`).toBeLessThan(10);
          expect(s.extras, `${run}: notes heard that weren't played`).toBeLessThanOrEqual(ACROSS_EXTRAS[scenario]);
        }
      }
    }
    console.info(rows.join('\n'));
  });
}

/**
 * A note's pitch is what rose as it began (see risenNote), and a note ringing on only fades: so no
 * note ringing, its own octave below included, makes a wrong note heard as the one planned.
 */
test('a wrong note picked over right ones ringing on is heard wrong: every other pair of a walk across strings a fret out, the fingers kept down', { timeout: 300_000 }, () => {
  for (const pattern of ACROSS) {
    for (const shift of [1, -1]) {
      for (const [bpm, perBeat] of [[80, 2], [120, 4]] as const) {
        const plan = planRun(spiderWalk(1, pattern), { bpm, perBeat });
        // Two wrong, two right: each wrong note is picked over right ones ringing (on a diagonal, its octave below).
        const offBy = plan.notes.map((_, i) => (Math.floor(i / 2) % 2 ? shift : 0));
        const { results } = time(plan, { ...ACROSS_SCENARIOS['fingers kept down'], offBy });
        const passed = results.flatMap(({ note, heard }, i) => (offBy[i] && heard?.midi === note.midi ? [i] : []));
        expect(passed, `${across(pattern)}, a fret ${shift > 0 ? 'up' : 'down'}, ${bpm} bpm ×${perBeat}: notes played a fret out, heard as planned`).toEqual([]);
      }
    }
  }
});
