// @vitest-environment happy-dom
/// <reference types="node" />
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { beforeEach, expect, test } from 'vitest';
import { themes } from '../ui/contrast.ts';
import { storageKey } from './storage.ts';
import { applyTheme } from './theme.ts';

// Read from disk: Vitest hands a test an imported stylesheet as empty, ?raw or not.
const here = dirname(fileURLToPath(import.meta.url));
const html = readFileSync(join(here, '../../index.html'), 'utf8');
const css = readFileSync(join(here, '../ui/base.css'), 'utf8');

const palettes = themes(css);
const DARK = palettes.dark.bg;
const LIGHT = palettes.light.bg;

const served = new DOMParser().parseFromString(html, 'text/html');
const inline = served.querySelector('head script:not([src])')?.textContent ?? '';
const themeColor = () => document.querySelector('meta[name="theme-color"]')?.getAttribute('content');

beforeEach(() => {
  localStorage.clear();
  document.documentElement.removeAttribute('data-theme');
  document.head.replaceChildren(document.importNode(served.querySelector('meta[name="theme-color"]')!));
});

/** Opens the page as it's served, with `saved` as the settings kept: its inline script runs before the app does. */
function open(saved: string | null) {
  if (saved !== null) localStorage.setItem(storageKey('settings:v1'), saved);
  new Function(inline)();
}

test("the page is served dark, the browser's bar the dark background", () => {
  expect(DARK).toMatch(/^#[0-9a-f]{6}$/i);
  expect(themeColor()).toBe(DARK);
});

test('a saved light theme is on before the app loads, the bar the light background', () => {
  expect(LIGHT).toMatch(/^#[0-9a-f]{6}$/i);
  open(JSON.stringify({ introDone: true, theme: 'light' }));
  expect(document.documentElement.dataset.theme).toBe('light');
  expect(themeColor()).toBe(LIGHT);
});

test('nothing saved, the dark theme, or settings that cannot be read leave the page dark', () => {
  for (const saved of [null, '{}', JSON.stringify({ theme: 'dark' }), JSON.stringify({ theme: 'sepia' }), 'null', '"light"', '{not json']) {
    document.documentElement.removeAttribute('data-theme');
    open(saved);
    expect(document.documentElement.dataset.theme, String(saved)).toBeUndefined();
    expect(themeColor(), String(saved)).toBe(DARK);
  }
});

test("the app's theme sets the palette and the browser's bar, however often it's applied", () => {
  const style = document.createElement('style');
  style.textContent = css;
  document.head.append(style);
  applyTheme('light');
  applyTheme('light');
  expect(document.documentElement.dataset.theme).toBe('light');
  expect(themeColor()).toBe(LIGHT);
  applyTheme('dark');
  expect(document.documentElement.dataset.theme).toBe('dark');
  expect(themeColor()).toBe(DARK);
});
