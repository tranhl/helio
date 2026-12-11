import { expect, test } from 'vitest';
import { gradeHeard, matchNotes, planRun, summarize } from './timing.ts';
import { gradeStrum } from '../rhythm/rhythm.ts';
import { spiderWalk } from './exercises.ts';
import { SCENARIOS, time } from './testing/run.ts';
import type { HeardNote } from './timing.types.ts';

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

test('a note is graded by windows 30% tighter than a strum’s: within 21 ms, then within 42, where a strum has 30 and 60', () => {
  const offsets = [0, 0.021, -0.021, 0.022, 0.042, -0.042, 0.043, -0.043, null];
  expect(offsets.map((offset) => gradeHeard(offset, false))).toEqual(['tight', 'tight', 'tight', 'close', 'close', 'close', 'late', 'early', 'missed']);
  expect(gradeHeard(0, true), 'on time, at the wrong pitch').toBe('wrong');
  expect([0.03, 0.031, 0.06, 0.061].map((offset) => gradeStrum(offset)), 'a strum’s windows, as they were').toEqual(['tight', 'close', 'close', 'late']);
});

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
