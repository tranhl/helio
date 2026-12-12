/**
 * The icons the app draws in or beside its text (see Icon.svelte): each one's drawing, on a
 * 24 x 24 grid, stroked in the text's colour with square caps unless it says otherwise.
 */
import type { IconName, IconRun } from './icons.types.ts';

export const ICONS: Record<IconName, string> = {
  check: '<path d="M4 12.5l5 5L20 6.5" stroke-width="3.5" />',
  cross: '<path d="M6 6l12 12M18 6L6 18" stroke-width="3.5" />',
  minus: '<path d="M5 12h14" stroke-width="3.5" />',
  plus: '<path d="M12 5v14M5 12h14" stroke-width="3.5" />',
  zigzag: '<path d="M3 12l3-5 4 10 4-10 4 10 3-5" />',
  clock: '<circle cx="12" cy="12" r="9" /><path d="M12 7v5h4" />',
  // The Settings button's: a ring of teeth around a ring.
  gear:
    '<circle cx="12" cy="12" r="8.4" stroke-width="3.2" stroke-dasharray="3.3 3.3" stroke-linecap="butt" />' +
    '<circle cx="12" cy="12" r="5.9" stroke-width="3.4" />',
  'arrow-up': '<path d="M12 20.5v-15M5.5 10.5L12 4l6.5 6.5" />',
  'arrow-down': '<path d="M12 3.5v15M5.5 13.5L12 20l6.5-6.5" />',
  'arrow-right': '<path d="M3.5 12h15M13.5 5.5L20 12l-6.5 6.5" />',
  'chevron-left': '<path d="M15 4.5L7.5 12l7.5 7.5" />',
  'chevron-right': '<path d="M9 4.5l7.5 7.5L9 19.5" />',
  dot: '<rect x="8" y="8" width="8" height="8" fill="currentColor" stroke="none" />',
  play: '<path d="M7 4v16l13-8z" fill="currentColor" stroke="none" />',
  stop: '<rect x="5.5" y="5.5" width="13" height="13" fill="currentColor" stroke="none" />',
  // Drills' ways back up: the fingers run the other way, and a group of four flipped about its middle.
  reverse: '<path d="M3.5 8h16M15.5 4l4 4-4 4M20.5 16h-16M8.5 12l-4 4 4 4" />',
  mirror:
    '<path d="M12 2v20" stroke-width="2" stroke-dasharray="2.5 3.33" stroke-linecap="butt" />' +
    '<path d="M9 4v16H2.5z" fill="currentColor" stroke="none" /><path d="M15 4v16h6.5z" fill="currentColor" fill-opacity="0.4" stroke="none" />',
  // An explainer's button's: an i, its dot square.
  info: '<rect x="9.5" y="2" width="5" height="5" fill="currentColor" stroke="none" /><path d="M12 10.5v11.5" stroke-width="5" stroke-linecap="butt" />',
  infinity:
    '<path d="M12 12c-2-3-3.8-4.5-5.5-4.5a4.5 4.5 0 0 0 0 9c1.7 0 3.5-1.5 5.5-4.5s3.8-4.5 5.5-4.5a4.5 4.5 0 0 1 0 9c-1.7 0-3.5-1.5-5.5-4.5z" />',
  // The theme button's: a ring and eight square rays, and a crescent cut from a ring.
  sun:
    '<circle cx="12" cy="12" r="4" />' +
    '<path d="M12 2.5v1M12 20.5v1M2.5 12h1M20.5 12h1M5.3 5.3l.7.7M18 18l.7.7M5.3 18.7l.7-.7M18 6l.7-.7" />',
  moon: '<path d="M10.9 3.6A8.5 8.5 0 1 0 20.4 13.1A7 7 0 0 1 10.9 3.6z" />',
};

const isIconName = (name: string): name is IconName => Object.hasOwn(ICONS, name);

/**
 * A line of text that names icons in braces, 'Try again from {gear} Settings.', as its words
 * and icons in order, each icon with the word after it (see IconText.svelte). A name in braces
 * that isn't an icon stays as written.
 */
export function iconRuns(text: string): IconRun[] {
  const parts = text.split(/\{([a-z-]+)\}/);
  const runs: IconRun[] = [];
  let rest = parts[0];
  for (let i = 1; i < parts.length; i += 2) {
    const [name, after] = [parts[i], parts[i + 1]];
    if (!isIconName(name)) {
      rest += `{${name}}${after}`;
      continue;
    }
    if (rest) runs.push({ text: rest });
    const word = /^\s*\S*/.exec(after)?.[0] ?? '';
    runs.push({ icon: name, word });
    rest = after.slice(word.length);
  }
  if (rest) runs.push({ text: rest });
  return runs;
}
