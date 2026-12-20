/**
 * A scale box played in one pattern, shared by the timing.scale.* test files: a file for each
 * pattern, and for threes one more for its triplets, so they run side by side (see across.ts).
 * A file's tests run one after the other, so the whole run waits for the longest file: more runs
 * go in a file of their own.
 */
import { expect, test } from 'vitest';
import { planRun } from '../timing.ts';
import { scaleRun } from '../exercises.ts';
import { BOX_NUMBERS } from '../../learn/scale/scale.ts';
import { SCENARIOS, time } from './run.ts';
import type { ScalePattern } from '../today.types.ts';

/**
 * Up to two notes of a run may be missed with each string ringing on: on the two lowest
 * strings, a note that starts just as one a step or less away stops ringing, or is picked
 * again while it still rings, brings too little that's new to stand out. A run with two
 * missed is still clean (see isClean).
 */
const MISSES: Record<string, number> = { 'fingers lifting': 1, 'each string ringing on': 2, 'a laptop mic': 1 };

/**
 * In triplets at 100 bpm, five notes a second, a third note may be missed with each string ringing
 * on (boxes 4 and 5, of 84 and 90 notes), on the way up and never the top note played twice. It's
 * the speed, not the triplets: sixteenths at 80 bpm miss the same notes. Still a clean run.
 */
const allowed = (scenario: string, perBeat: number) => MISSES[scenario] + (perBeat === 3 && scenario === 'each string ringing on' ? 1 : 0);

/** Notes to a click, as a run's name says them. */
const SAID: Record<number, string> = { 2: 'eighths', 3: 'triplets' };

/**
 * The tests of one pattern in one note value: every box at 60 and 100 bpm, a test for each way of
 * playing (10 runs each). In eighths, or in triplets, which only threes is played in (see
 * noteValuesFor).
 */
export function testScale(pattern: ScalePattern, perBeat: 2 | 3 = 2) {
  for (const [scenario, playing] of Object.entries(SCENARIOS)) {
    test(`a scale box played ${pattern} in ${SAID[perBeat]} is heard right, the notes crossing strings back and forth: ${scenario}`, { timeout: 300_000 }, () => {
      const rows: string[] = [];
      for (const box of BOX_NUMBERS) {
        for (const bpm of [60, 100]) {
          const run = `${scenario}: box ${box} ${pattern} at ${bpm} bpm in ${SAID[perBeat]}`;
          const s = time(planRun(scaleRun(box, pattern), { bpm, perBeat }), playing);
          rows.push(`${run}: right ${s.right}/${s.notes}, error ${s.medianError} ms, extras ${s.extras} ${s.misses.join('; ')}`);
          expect(s.notes - s.right, `${run}: notes not heard right`).toBeLessThanOrEqual(allowed(scenario, perBeat));
          expect(s.medianError, `${run}: median timing error, ms`).toBeLessThan(3);
        }
      }
      console.info(rows.join('\n'));
    });
  }
}
