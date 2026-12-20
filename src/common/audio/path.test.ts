import { expect, test } from 'vitest';
import { PathTracker } from './path.ts';
import { mulberry32 } from './testing/synth.ts';

const SR = 48000;
const SURE = 1; // samples a hearing may be out by
const seconds = (t: number) => Math.round(t * SR);

/** A tracker that has heard a click four times, 0.6 s apart, from `at` seconds: `delay(t)` is where it truly is, `chance` what each hearing is out by. */
function countIn(tracker: PathTracker<string>, at: number, delay: (t: number) => number, chance = () => 0) {
  for (let i = 0; i < 4; i++) {
    const t = at + 0.6 * i;
    if (tracker.knows('click')) tracker.heard('click', seconds(t), delay(t) + chance(), SURE);
    else tracker.anchor('click', seconds(t), delay(t) + chance(), SURE);
  }
}

test('a delay that drifts is followed from the second hearing on', () => {
  const tracker = new PathTracker<string>(SR);
  const delay = (t: number) => 3000 + 100e-6 * SR * t; // 100 parts per million
  tracker.anchor('click', 0, delay(0), SURE);
  expect(tracker.place('click', seconds(0.6)), 'heard once: where it was').toBeCloseTo(3000, 6);
  tracker.heard('click', seconds(0.6), delay(0.6), SURE);
  expect(Math.abs(tracker.place('click', seconds(1.2))! - delay(1.2)), 'heard twice: samples out at the next').toBeLessThan(0.2);
  tracker.heard('click', seconds(1.2), delay(1.2), SURE);
  tracker.heard('click', seconds(1.8), delay(1.8), SURE);
  expect(Math.abs(tracker.place('click', seconds(2.4))! - delay(2.4)), 'heard four times').toBeLessThan(0.02);
  expect((tracker.drift / SR) * 1e6, 'the drift, parts per million').toBeCloseTo(100, 0);
});

test('a second sound first heard while the delay drifts is placed by the drift, not against it', () => {
  const tracker = new PathTracker<string>(SR);
  const drift = 100e-6 * SR;
  tracker.anchor('accent', 0, 3000, SURE);
  tracker.anchor('beat', seconds(0.6), 3200 + drift * 0.6, SURE);
  tracker.heard('beat', seconds(1.2), 3200 + drift * 1.2, SURE);
  // The accent hasn't been heard since, and is found where the beat says the path has drifted to.
  expect(Math.abs(tracker.place('accent', seconds(2.4))! - (3000 + drift * 2.4)), 'the accent, samples out').toBeLessThan(0.5);
  expect(Math.abs(tracker.place('beat', seconds(1.8))! - (3200 + drift * 1.8)), 'the beat, samples out').toBeLessThan(0.2);
});

test('how far off a sound may be is small a beat on and grows through a long pause, and it is never further off than that', () => {
  const rows = [0, 50].map((ppm) => {
    const delay = (t: number) => 3000 + ppm * 1e-6 * SR * t;
    let [worst, soon, late] = [0, 0, 0];
    for (let seed = 1; seed <= 200; seed++) {
      const rand = mulberry32(seed);
      const chance = () => 2 * rand() - 1;
      const tracker = new PathTracker<string>(SR);
      countIn(tracker, 0, delay, chance);
      countIn(tracker, 40, delay, chance);
      for (const on of [0.6, 30, 600, 2400]) {
        const at = 40 + 1.8 + on;
        const out = Math.abs(tracker.place('click', seconds(at))! - delay(at));
        worst = Math.max(worst, out / tracker.doubt('click', seconds(at)));
        if (on === 0.6) soon = Math.max(soon, tracker.doubt('click', seconds(at)));
        if (on === 2400) late = Math.max(late, out);
      }
    }
    return { ppm, worst, soon, late };
  });
  console.info(rows.map((r) => `drifting ${r.ppm} ppm, two count-ins 40 s apart: a beat on it's looked for ${((r.soon / SR) * 1000).toFixed(2)} ms either side at most; forty minutes on it's ${((r.late / SR) * 1000).toFixed(2)} ms off at worst, ${r.worst.toFixed(2)} of how far it's looked for`).join('\n'));
  for (const r of rows) {
    expect(r.soon / SR, `${r.ppm} ppm: seconds either side a beat on`).toBeLessThan(0.0005);
    expect(r.worst, `${r.ppm} ppm: how far off, as a share of how far it's looked for`).toBeLessThan(1);
  }
  // With one count-in only, the drift is known too roughly to say where a click is a minute on.
  const tracker = new PathTracker<string>(SR);
  const rand = mulberry32(7);
  countIn(tracker, 0, () => 3000, () => 2 * rand() - 1);
  expect(tracker.doubt('click', seconds(1.8 + 60)) / SR, 'one count-in, a minute on: seconds either side').toBeGreaterThan(0.001);
});

test('a sound found clearly far from where it could be is a step in the path: it is there from then on, and the drift stands', () => {
  const tracker = new PathTracker<string>(SR);
  countIn(tracker, 0, () => 3000);
  countIn(tracker, 40, () => 3000);
  tracker.heard('click', seconds(60), 3150, SURE);
  expect(Math.abs(tracker.place('click', seconds(60.6))! - 3150), 'samples out at the next').toBeLessThan(0.5);
  expect(Math.abs(tracker.drift / SR) * 1e6, 'the drift, parts per million').toBeLessThan(1);
});

test('a hearing that is unsure moves it less, and a sound dropped is unknown again', () => {
  const [sure, unsure] = [SURE, 4].map((by) => {
    const tracker = new PathTracker<string>(SR);
    countIn(tracker, 0, () => 3000);
    tracker.heard('click', seconds(2.4), 3001, by);
    return tracker.place('click')! - 3000;
  });
  expect(sure).toBeGreaterThan(0.3);
  expect(unsure).toBeLessThan(sure / 3);
  expect(unsure).toBeGreaterThan(0);
  const tracker = new PathTracker<string>(SR);
  countIn(tracker, 0, () => 3000);
  tracker.drop('click');
  expect(tracker.knows('click')).toBe(false);
  expect(tracker.place('click')).toBeNull();
  expect(tracker.doubt('click', 0)).toBe(Infinity);
});
