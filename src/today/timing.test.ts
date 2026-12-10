import { expect, test } from 'vitest';
import { matchNotes, planRun, summarize } from './timing.ts';
import { SCALE_PATTERNS, scaleRun, spiderWalk } from './exercises.ts';
import { BOX_NUMBERS } from '../learn/scale/scale.ts';
import { time } from './testing/run.ts';
import type { HeardNote } from './timing.types.ts';
import type { Playing } from './testing/run.types.ts';

test('a run puts its notes on the beat: eighths at 120 bpm are 0.25 s apart', () => {
  const plan = planRun(spiderWalk(1), { bpm: 120, perBeat: 2 });
  expect(plan.slot).toBe(0.25);
  expect(plan.notes[2]).toEqual({ string: 0, fret: 3, midi: 43, at: 0.5 });
  expect(plan.length, 'the last of its 44 notes').toBeCloseTo(43 * 0.25);
});

test('each note heard goes to the planned note nearest it; one in the count-in, or a second for the same note, is an extra', () => {
  const plan = planRun(spiderWalk(1), { bpm: 60, perBeat: 1 }); // a note a second
  const heard: HeardNote[] = [
    { at: -0.8, midi: 41, lag: 0.08 }, // the count-in
    { at: 0.02, midi: 41, lag: 0.08 },
    { at: 0.98, midi: 42, lag: 0.08 },
    { at: 1.2, midi: 42, lag: 0.08 }, // the same note again, further off
    { at: 3.05, midi: 40, lag: 0.08 }, // the wrong pitch
  ];
  const { results, extras } = matchNotes(plan, heard);
  expect(results.slice(0, 4).map((r) => r.heard?.at ?? null)).toEqual([0.02, 0.98, null, 3.05]);
  expect(extras.map((e) => e.at)).toEqual([-0.8, 1.2]);
  expect(summarize(results, extras)).toMatchObject({ notes: 44, found: 3, right: 2, medianError: 20, meanOffset: 17, extras: 2 });
});

const SCENARIOS: Record<string, Playing> = {
  'fingers lifting': {},
  'each string ringing on': { ring: 0.3 },
  'a laptop mic': { lowCutHz: 200, noiseDb: -45 },
};

for (const [scenario, playing] of Object.entries(SCENARIOS)) {
  test(`single notes are timed to within 10 ms and heard right, quarters to sixteenths at 60 to 120 bpm: ${scenario}`, { timeout: 300_000 }, () => {
    const rows: string[] = [];
    for (const perBeat of [1, 2, 4]) {
      for (const bpm of [60, 80, 100, 120]) {
        const run = `${scenario}, ${bpm} bpm ×${perBeat} (${Math.round(60_000 / bpm / perBeat)} ms apart)`;
        const s = time(planRun(spiderWalk(1), { bpm, perBeat }), playing);
        rows.push(
          `${run}: right ${s.right}/${s.notes}, found ${s.found}, error ${s.medianError} ms (mean ${s.meanOffset}, spread ${s.spread}), ` +
            `lag ${s.medianLag} ms, extras ${s.extras} ${s.misses.join('; ')}`,
        );
        expect(s.right, `${run}: notes heard right`).toBeGreaterThanOrEqual(s.notes - 1);
        expect(s.medianError, `${run}: median timing error, ms`).toBeLessThan(10);
        expect(s.extras, `${run}: notes heard that weren't played`).toBeLessThanOrEqual(1);
      }
    }
    console.info(rows.join('\n'));
  });
}

/**
 * Up to two notes of a run may be missed with each string ringing on: on the two lowest
 * strings, a note that starts just as one a step or less away stops ringing, or is picked
 * again while it still rings, brings too little that's new to stand out. A run with two
 * missed is still clean (see isClean).
 */
const MISSES: Record<string, number> = { 'fingers lifting': 1, 'each string ringing on': 2, 'a laptop mic': 1 };

// A test for each way of playing, so each has the time limit to itself: 40 runs each.
for (const [scenario, playing] of Object.entries(SCENARIOS)) {
  test(`a scale box in each pattern is heard right, the notes crossing strings back and forth: ${scenario}`, { timeout: 300_000 }, () => {
    const rows: string[] = [];
    for (const pattern of SCALE_PATTERNS) {
      for (const box of BOX_NUMBERS) {
        for (const bpm of [60, 100]) {
          const run = `${scenario}: box ${box} ${pattern} at ${bpm} bpm in eighths`;
          const s = time(planRun(scaleRun(box, pattern), { bpm, perBeat: 2 }), playing);
          rows.push(`${run}: right ${s.right}/${s.notes}, error ${s.medianError} ms, extras ${s.extras} ${s.misses.join('; ')}`);
          expect(s.notes - s.right, `${run}: notes not heard right`).toBeLessThanOrEqual(MISSES[scenario]);
          expect(s.medianError, `${run}: median timing error, ms`).toBeLessThan(10);
        }
      }
    }
    console.info(rows.join('\n'));
  });
}

test('a loud click heard back through the speakers is taken for the pick by a player behind the beat; taken out of the audio first, it is not', () => {
  const plan = planRun(spiderWalk(1), { bpm: 100, perBeat: 2 });
  // 40 ms behind a click three times as loud as the pick: the click lands just before every other note.
  const behind = { late: 0.04, click: 3 };
  const left = time(plan, { ...behind, leftIn: true });
  const taken = time(plan, behind);
  console.info(`a loud click, played 40 ms behind: timing error ${left.medianError} ms with the click left in, ${taken.medianError} ms with it taken out`);
  expect(left.medianError, 'timing error with the click left in, ms').toBeGreaterThan(15);
  expect(taken.medianError, 'timing error with the click taken out, ms').toBeLessThan(10);
  expect(taken.right, 'notes heard right with the click taken out').toBeGreaterThanOrEqual(taken.notes - 1);
});
