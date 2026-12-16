import { expect, test } from 'vitest';
import { chordOf } from '../chords/chords.ts';
import { magnitudeSpectrum } from './fft.ts';
import { analyseSpectrum } from './chroma.ts';
import { ownPartials } from './partials.ts';
import { sine } from './testing/synth.ts';

const SR = 48000;
const STRINGS = 'EADGBe';
/** Each string's own partials, by harmonic: "E 1,5". */
const written = (id: string) => ownPartials(chordOf(id).frets).map(({ string, partials }) => `${STRINGS[string]} ${partials.map((p) => p.h).join(',')}`);

test("a string's own partials are the harmonics that no other string of the chord makes", () => {
  const em = written('Em');
  // The low E's 2nd, 3rd and 4th harmonics are the D, B and high e strings' notes; its 5th, a G♯, is nobody else's.
  expect(em).toContain('E 1,5');
  expect(em.map((s) => s[0])).toContain('G');
  // G's top G is two octaves over its low one, so every harmonic of it is the low one's as well.
  expect(written('G').map((s) => s[0])).not.toContain('e');
});

test('a string left out of the chord has none, and every partial is in the band listened to', () => {
  expect(written('D').map((s) => s[0])).not.toContain('E');
  for (const id of ['C', 'G', 'D', 'Em', 'Am', 'A', 'E', 'Dm']) {
    for (const { midi, h } of ownPartials(chordOf(id).frets).flatMap((s) => s.partials)) {
      const hz = h * 440 * 2 ** ((midi - 69) / 12);
      expect(hz >= 70 && hz <= 1400, `${id}: ${hz.toFixed(0)} Hz`).toBeTruthy();
    }
  }
});

test('a partial is read where the guitar is tuned to, and as silent where nothing stands out', () => {
  const G3 = 55;
  const D4 = 62;
  const hz = (midi: number, cents: number) => 440 * 2 ** ((midi - 69 + cents / 100) / 12);
  for (const cents of [-25, 0, 25]) {
    const samples = sine(hz(G3, cents), { sampleRate: SR, length: 16384, amplitude: 0.1 });
    sine(hz(D4, cents), { sampleRate: SR, length: 16384, amplitude: 0.025 }).forEach((v, i) => (samples[i] += v));
    const partials = analyseSpectrum(magnitudeSpectrum(samples), SR)?.partials;
    expect(partials?.at({ midi: G3, h: 1 }), `${cents} cents`).toBeCloseTo(1, 1);
    expect(partials?.at({ midi: D4, h: 1 }), `${cents} cents`).toBeCloseTo(0.25, 1);
    expect(partials?.at({ midi: 59, h: 1 }), `${cents} cents`).toBe(0);
  }
});
