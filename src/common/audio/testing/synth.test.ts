import { expect, test, vi } from 'vitest';
import { strum } from './synth.ts';
import type { StrumOptions } from './synth.types.ts';

// strum() keeps the strums it has made and their strings (see synth.ts). What it hands out must
// be what it would have made with nothing kept.

const G = [3, 2, 0, 0, 0, 3];
const F = [1, 3, 3, 2, 1, 1];

/** The strum from a synth loaded afresh, which has nothing kept. */
async function afresh(frets: number[], options: StrumOptions): Promise<Float32Array> {
  vi.resetModules();
  const { strum: fresh } = await import('./synth.ts');
  return fresh(frets, options);
}

/** Where two sounds first differ, or -1: every sample the same, and as many of them. */
function differsAt(a: Float32Array, b: Float32Array): number {
  if (a.length !== b.length) return Math.min(a.length, b.length);
  return a.findIndex((sample, i) => sample !== b[i]);
}

test('a strum asked for again, shorter or longer, is the one made afresh', async () => {
  const options: StrumOptions = { seed: 5, offset: -0.01, pick: 0.4, body: 0.5, lowCutHz: 150, sympathetic: [2] };
  // Made, cut from the one kept, played on past it, and handed out whole.
  for (const length of [9000, 4000, 20001, 20001]) {
    expect(differsAt(strum(G, { ...options, length }), await afresh(G, { ...options, length })), `${length} samples`).toBe(-1);
  }
});

test('strings kept from one strum are the same in another', async () => {
  // The same strings under a louder hand, an amp, a string muted, and a mic that cuts the low ones only.
  const ways: StrumOptions[] = [{ seed: 8 }, { seed: 8, level: 2 }, { seed: 8, drive: 2, cabHz: 4500 }, { seed: 8, muted: [1] }, { seed: 8, lowCutHz: 120 }, { seed: 8, length: 30000 }];
  for (const options of ways) expect(differsAt(strum(G, options), await afresh(G, options)), JSON.stringify(options)).toBe(-1);
});

test('a strum with a string buzzing under the pick is kept at its own length only', async () => {
  // Its pick's noise is drawn after its buzz's, which is drawn all the way along: a shorter one isn't the start of a longer one.
  const options: StrumOptions = { seed: 9, offset: 0, buzz: [2], pick: 0.3 };
  const long = strum(F, { ...options, length: 12000 });
  const short = strum(F, { ...options, length: 5000 });
  expect(differsAt(short, await afresh(F, { ...options, length: 5000 }))).toBe(-1);
  expect(differsAt(short, long.slice(0, 5000))).not.toBe(-1);
});

test("writing to a strum handed out doesn't change the one kept", () => {
  const first = strum(G, { seed: 6 });
  const copy = first.slice();
  first.fill(1);
  expect(differsAt(strum(G, { seed: 6 }), copy)).toBe(-1);
  strum(G, { seed: 6 }).fill(1);
  expect(differsAt(strum(G, { seed: 6 }), copy)).toBe(-1);
});
