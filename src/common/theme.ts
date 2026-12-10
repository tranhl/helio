/**
 * The page's theme. base.css holds both palettes and picks one by <html data-theme>; the
 * browser's own bar (theme-color) takes the page's background. index.html's inline script does
 * the same for a saved light theme before the app loads, so the page never flashes dark first.
 */
import type { Theme } from '../settings/settings.types.ts';

/** What the accent is called where a lesson's words name it: the light theme's is too deep to call yellow. */
export const ACCENT_NAMES: Record<Theme, string> = { dark: 'yellow', light: 'gold' };

export function applyTheme(theme: Theme): void {
  const root = document.documentElement;
  root.dataset.theme = theme;
  const background = getComputedStyle(root).getPropertyValue('--bg').trim();
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', background);
}
