/**
 * A scale box played in one pattern, shared by the timing.scale.* test files: a file for each
 * pattern, so the four run side by side (see across.ts).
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

/** The tests of one pattern: every box at 60 and 100 bpm, a test for each way of playing (10 runs each). */
export function testScale(pattern: ScalePattern) {
  for (const [scenario, playing] of Object.entries(SCENARIOS)) {
    test(`a scale box played ${pattern} is heard right, the notes crossing strings back and forth: ${scenario}`, { timeout: 300_000 }, () => {
      const rows: string[] = [];
      for (const box of BOX_NUMBERS) {
        for (const bpm of [60, 100]) {
          const run = `${scenario}: box ${box} ${pattern} at ${bpm} bpm in eighths`;
          const s = time(planRun(scaleRun(box, pattern), { bpm, perBeat: 2 }), playing);
          rows.push(`${run}: right ${s.right}/${s.notes}, error ${s.medianError} ms, extras ${s.extras} ${s.misses.join('; ')}`);
          expect(s.notes - s.right, `${run}: notes not heard right`).toBeLessThanOrEqual(MISSES[scenario]);
          expect(s.medianError, `${run}: median timing error, ms`).toBeLessThan(10);
        }
      }
      console.info(rows.join('\n'));
    });
  }
}
