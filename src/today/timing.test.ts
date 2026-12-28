import { expect, test } from 'vitest';
import { matchNotes, planRun, startLevel, summarize, worstGrade } from './timing.ts';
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
    { at: -0.8, midi: 41, level: 0.1, lag: 0.08 }, // the count-in
    { at: 0.02, midi: 41, level: 0.1, lag: 0.08 },
    { at: 0.98, midi: 42, level: 0.1, lag: 0.08 },
    { at: 1.2, midi: 42, level: 0.1, lag: 0.08 }, // the same note again, further off
    { at: 3.05, midi: 40, level: 0.1, lag: 0.08 }, // the wrong pitch
  ];
  const { results, extras } = matchNotes(plan, heard);
  expect(results.slice(0, 4).map((r) => r.heard?.at ?? null)).toEqual([0.02, 0.98, null, 3.05]);
  expect(extras.map((e) => e.at)).toEqual([-0.8, 1.2]);
  expect(summarize(results, extras)).toMatchObject({ notes: 44, found: 3, right: 2, medianError: 20, meanOffset: 17, extras: 2 });
});

for (const [scenario, playing] of Object.entries(SCENARIOS)) {
  test(`single notes are timed to within 3 ms and heard right, quarters to sixteenths at 60 to 120 bpm: ${scenario}`, { timeout: 300_000 }, () => {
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
        expect(s.medianError, `${run}: median timing error, ms`).toBeLessThan(3);
        expect(s.extras, `${run}: notes heard that weren't played`).toBeLessThanOrEqual(1);
      }
    }
    console.info(rows.join('\n'));
  });
}

test('a note is as loud as its first 30 ms; one whose start was only put roughly, as its first 60, so that 30 ms of silence ahead of it don\'t make it silent', () => {
  const SR = 48000;
  const audio = new Float32Array(SR / 2);
  const begins = 0.2 * SR; // a tone of amplitude 0.2 from here on: 0.141 RMS
  for (let i = begins; i < audio.length; i++) audio[i] = 0.2 * Math.sin((2 * Math.PI * 440 * (i - begins)) / SR);
  expect(startLevel(audio, begins, SR, true)).toBeCloseTo(0.2 / Math.SQRT2, 3);
  // Put 30 ms ahead of the note: silence for the first 30 ms, and the note in the next 30.
  const ahead = begins - 0.03 * SR;
  expect(startLevel(audio, ahead, SR, true), 'by its first 30 ms').toBe(0);
  expect(startLevel(audio, ahead, SR, false), 'by its first 60 ms: 3 dB under the note').toBeCloseTo(0.1, 3);
  // Gone from the audio by the time it's read, at either end.
  expect(startLevel(audio, -1, SR, true)).toBe(0);
  expect(startLevel(audio, audio.length - 0.02 * SR, SR, true)).toBe(0);
});

test('a run is heard the same whether every frame\'s level is worked out, as the listener does, or only where the timer goes by it', () => {
  // The timer must go on using `voiced` only together with the newest slice's level, or the tests' short cut is wrong.
  const plan = planRun(spiderWalk(1), { bpm: 120, perBeat: 1 });
  for (const playing of [{ noiseDb: -45, lowCutHz: 200 }, { late: 0.04, click: 3 }]) {
    const quick = time(plan, playing);
    const every = time(plan, { ...playing, everyLevel: true });
    expect(quick.results.map((r) => r.heard), JSON.stringify(playing)).toEqual(every.results.map((r) => r.heard));
    expect(quick.extras).toBe(every.extras);
    expect(quick.right, 'notes heard right').toBeGreaterThan(plan.notes.length / 2);
  }
});

test('a run is timed by the click as the microphone hears it, whatever latency the browser reports; with no click heard back, by what it reports', () => {
  const plan = planRun(spiderWalk(1), { bpm: 100, perBeat: 2 });
  // The click really comes back 62 ms after it's played.
  const rows = [0.031, 0.062, 0.12].map((told) => ({ told, ...time(plan, { told }) }));
  const deaf = time(plan, { told: 0.031, click: 0 });
  console.info(
    rows.map((r) => `told ${r.told * 1000} ms: notes ${r.meanOffset} ms late on average, error ${r.medianError} ms`).join('\n') +
      `\ntold 31 ms, with headphones on: notes ${deaf.meanOffset} ms late on average`,
  );
  for (const r of rows) {
    expect(Math.abs(r.meanOffset ?? NaN), `told ${r.told * 1000} ms: how late the notes read on average, ms`).toBeLessThan(2);
    expect(r.medianError, `told ${r.told * 1000} ms: median timing error, ms`).toBeLessThan(3);
    expect(r.right, `told ${r.told * 1000} ms: notes heard right`).toBeGreaterThanOrEqual(r.notes - 1);
  }
  // Nothing to measure by: every note reads late by what the browser left out, 31 ms here.
  expect(deaf.meanOffset, 'with headphones on: how late the notes read, ms').toBeGreaterThan(28);
  expect(deaf.meanOffset, 'with headphones on: how late the notes read, ms').toBeLessThan(34);
});

test('a loud click heard back through the speakers is taken for the pick by a player behind the beat; taken out of the audio first, it is not', () => {
  const plan = planRun(spiderWalk(1), { bpm: 100, perBeat: 2 });
  // 40 ms behind a click three times as loud as the pick: the click lands just before every other note.
  const behind = { late: 0.04, click: 3 };
  const left = time(plan, { ...behind, leftIn: true });
  const taken = time(plan, behind);
  console.info(`a loud click, played 40 ms behind: timing error ${left.medianError} ms with the click left in, ${taken.medianError} ms with it taken out`);
  expect(left.medianError, 'timing error with the click left in, ms').toBeGreaterThan(10);
  expect(taken.medianError, 'timing error with the click taken out, ms').toBeLessThan(3);
  expect(taken.right, 'notes heard right with the click taken out').toBeGreaterThanOrEqual(taken.notes - 1);
});

test('a group of notes goes as its worst note went: in time, then near it, then early or late, then wrong or missed, the first where two are as bad', () => {
  expect(worstGrade(['tight', 'tight', 'tight', 'tight'])).toBe('tight');
  expect(worstGrade(['tight', 'close', 'tight', 'tight'])).toBe('close');
  expect(worstGrade(['close', 'late', 'early', 'tight'])).toBe('late');
  expect(worstGrade(['early', 'close', 'late', 'tight'])).toBe('early');
  expect(worstGrade(['late', 'missed', 'wrong', 'tight'])).toBe('missed');
  expect(worstGrade(['wrong', 'tight', 'missed', 'close'])).toBe('wrong');
});
