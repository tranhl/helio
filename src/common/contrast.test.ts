/// <reference types="node" />
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, test } from 'vitest';
import { PAIRS, groundName, ratio, themes } from './contrast.ts';
import type { Pair } from './contrast.types.ts';

// Read from disk: Vitest hands a test an imported stylesheet as empty.
const css = readFileSync(join(dirname(fileURLToPath(import.meta.url)), 'base.css'), 'utf8');

for (const [theme, palette] of Object.entries(themes(css))) {
  for (const pair of PAIRS) {
    test(`${theme}: ${pair.ink} on ${groundName(pair.ground)} holds ${pair.floor}:1, for ${pair.why}`, () => {
      expect(ratio(palette, pair)).toBeGreaterThanOrEqual(pair.floor);
    });
  }
}

const sample = { white: '#ffffff', black: '#000000', grey: '#767676', lighter: '#777777', shade: 'rgba(0, 0, 0, 0.4)', shaded: '#999999' };
const pair = (ink: Pair['ink'], ground: Pair['ground']): Pair => ({ ink, ground, floor: 4.5, why: 'a test' });

test('contrast is measured as WCAG 2 measures it, whichever of the two is lighter', () => {
  expect(ratio(sample, pair('black', 'white'))).toBeCloseTo(21);
  expect(ratio(sample, pair('white', 'black'))).toBeCloseTo(21);
  expect(ratio(sample, pair('grey', 'white'))).toBeCloseTo(4.54);
  expect(ratio(sample, pair('lighter', 'white'))).toBeCloseTo(4.48);
});

test('a see-through ground is measured as it shows, laid over the one under it', () => {
  expect(ratio(sample, pair('black', { tint: 'shade', over: 'white' }))).toBeCloseTo(ratio(sample, pair('black', 'shaded')));
  expect(() => ratio(sample, pair('black', 'shade'))).toThrow(/--shade/);
});

test('a pair that names a variable the palette lacks fails', () => {
  expect(() => ratio(sample, pair('ink', 'white'))).toThrow(/--ink/);
  expect(() => ratio(sample, pair('black', { tint: 'shade', over: 'page' }))).toThrow(/--page/);
});

test('the light palette is the dark one with its own values over it', () => {
  const { dark, light } = themes(":root { --bg: #000000; --text: #ffffff; } :root[data-theme='light'] { --bg: #ffffff; }");
  expect(dark).toEqual({ bg: '#000000', text: '#ffffff' });
  expect(light).toEqual({ bg: '#ffffff', text: '#ffffff' });
});
