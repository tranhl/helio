import { expect, test } from 'vitest';
import { CHORD_MAP, chordOf } from '../chords/chords.ts';
import { buildTemplates, judgeChroma, NOTE_LOW, STRICTNESS } from './chroma.ts';
import { StringEar } from './string-ear.ts';
import { PLAIN, SAMPLE_RATE, STRIKE, strumAny } from './testing/any-guitar.ts';
import { framesOf } from './testing/frames.ts';
import type { Mistake } from './testing/any-guitar.types.ts';

const templates = buildTemplates([...CHORD_MAP.values()]);
const G = 3;
/** A guitar whose body resonates right at its open G string, as most come near to. */
const RESONANT = { ...PLAIN, top: 196, body: 1.2 };

/** What is made of each frame of a strum, from 0.6 s after it. */
function heard(id: string, { knobs = RESONANT, mistake = null as Mistake | null, seed = 1, level = STRICTNESS.normal } = {}) {
  const ear = new StringEar();
  return [...framesOf(strumAny(chordOf(id).frets, knobs, mistake, seed), SAMPLE_RATE)].flatMap((frame) => {
    ear.frame(frame);
    if (frame.end < STRIKE + 0.6 || !frame.chroma || !frame.notes) return [];
    return [{ ...judgeChroma(frame.chroma, id, templates, level, ear), notes: frame.notes }];
  });
}

test("a string whose note the guitar's body swallows is still heard, by its harmonics", () => {
  for (const seed of [1, 2, 3]) {
    const frames = heard('Em', { seed });
    // The G string's own note is gone, under the share of the loudest that it was once judged by. This is why it can't be gone by alone.
    const note = (notes: Float64Array) => notes[55 - NOTE_LOW] / Math.max(...notes);
    expect(frames.some((f) => note(f.notes) < STRICTNESS.normal.minString), `seed ${seed}: the note fades, or this test proves nothing`).toBeTruthy();
    expect(frames.filter((f) => f.missing.length || f.unsure.length).length, `seed ${seed}`).toBe(0);
  }
});

test('the same string left out, or deadened, is heard to be silent', () => {
  for (const kind of ['silent', 'deadened'] as const) {
    for (const seed of [1, 2, 3]) {
      const frames = heard('Em', { mistake: { kind, string: G }, seed });
      expect(frames.filter((f) => f.missing.join() === `${G}`).length / frames.length, `${kind}, seed ${seed}`).toBeGreaterThan(0.9);
    }
  }
});

test('nothing is told of a string until the strike is over, and then it is', () => {
  const ear = new StringEar();
  const { own } = templates.find((t) => t.id === 'Em')!.voicing!;
  const told: number[] = [];
  for (const frame of framesOf(strumAny(chordOf('Em').frets, PLAIN, null, 1), SAMPLE_RATE)) {
    ear.frame(frame);
    if (ear.weigh(own)) told.push(frame.end - STRIKE);
  }
  expect(told[0]).toBeGreaterThan(0.38);
  expect(told[0]).toBeLessThan(0.55);
});

test('strums too close together to be heard one by one are still judged', () => {
  const ear = new StringEar();
  const { own } = templates.find((t) => t.id === 'Em')!.voicing!;
  const one = strumAny(chordOf('Em').frets, PLAIN, null, 1, 3);
  const apart = Math.round(0.3 * SAMPLE_RATE);
  const strums = one.map((_, i) => Array.from({ length: 8 }, (_, n) => one[i - n * apart] ?? 0).reduce((a, b) => a + b, 0));
  const told = [...framesOf(strums, SAMPLE_RATE)].filter((frame) => {
    ear.frame(frame);
    return frame.end > 0.6 && frame.end < 2.4 && ear.weigh(own);
  });
  expect(told.length).toBeGreaterThan(40);
});

test('a level that does not ask for every string has none in doubt', () => {
  const frames = heard('Em', { mistake: { kind: 'silent', string: G }, level: STRICTNESS.lenient });
  expect(frames.every((f) => f.ok)).toBeTruthy();
});
