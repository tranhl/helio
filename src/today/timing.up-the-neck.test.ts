import { expect, test } from 'vitest';
import { planRun } from './timing.ts';
import { spiderWalk } from './exercises.ts';
import { SCENARIOS, time } from './testing/run.ts';
import type { SpiderPattern } from './today.types.ts';

/**
 * Walks up the neck from fret 5, Drills' own, till the pinky is on the 12th (see spiderWalk): on
 * one string, reversed, each string 5 6 7 8, 9 8 7 6, 7 8 9 10, 11 10 9 8, 9 10 11 12; and the
 * diagonal, reversed, across four strings each time. So frets 5 to 12, where the walk in place
 * from fret 1 (see timing.test.ts) plays 1 to 4. From fret 1 they'd be 216 and 108 notes, not 120
 * and 60, and this file over a minute.
 */
const CLIMBS = {
  'one string, reversed': { order: '1234', strings: [0, 0, 0, 0], reverse: true, mirror: false, upTheNeck: true },
  'diagonal, reversed': { order: '1234', strings: [0, 1, 2, 3], reverse: true, mirror: false, upTheNeck: true },
} satisfies Record<string, SpiderPattern>;

/**
 * Notes of a run that may be missed, in eighths and in sixteenths. On one string, one, as in place
 * (see timing.test.ts), where none are. On the diagonal, as across strings in place (see
 * testing/across.ts): one in eighths and three in sixteenths each time down and back, and from fret
 * 5 it goes down and back twice, then down once more. None are in eighths. In sixteenths at 120 bpm
 * with each string ringing on, nine of the 60 are, up to three each time across, which leaves a run
 * short of clean (see isClean), as in place; none anywhere else.
 */
const MISSES: Record<keyof typeof CLIMBS, Record<number, number>> = { 'one string, reversed': { 2: 1, 4: 1 }, 'diagonal, reversed': { 2: 3, 4: 9 } };

for (const [scenario, playing] of Object.entries(SCENARIOS)) {
  test(`a walk up the neck, to the pinky on the 12th fret, is timed to within 3 ms and heard right, eighths and sixteenths at 60 and 120 bpm: ${scenario}`, { timeout: 300_000 }, () => {
    const rows: string[] = [];
    for (const [name, pattern] of Object.entries(CLIMBS) as [keyof typeof CLIMBS, SpiderPattern][]) {
      for (const perBeat of [2, 4]) {
        for (const bpm of [60, 120]) {
          const run = `${scenario}: ${name}, ${bpm} bpm ×${perBeat}`;
          const s = time(planRun(spiderWalk(5, pattern), { bpm, perBeat }), playing);
          rows.push(`${run}: right ${s.right}/${s.notes}, error ${s.medianError} ms, extras ${s.extras} ${s.misses.join('; ')}`);
          expect(s.notes - s.right, `${run}: notes not heard right`).toBeLessThanOrEqual(MISSES[name][perBeat]);
          expect(s.medianError, `${run}: median timing error, ms`).toBeLessThan(3);
          // None are heard; one may be, as in place (see testing/across.ts).
          expect(s.extras, `${run}: notes heard that weren't played`).toBeLessThanOrEqual(1);
        }
      }
    }
    console.info(rows.join('\n'));
  });
}
