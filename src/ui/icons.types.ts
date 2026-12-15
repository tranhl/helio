/** The icons' types (see icons.ts and Icon.svelte). */

/** An icon the app draws in or beside its text, in place of a glyph: named for what it draws. */
export type IconName =
  | 'check'
  | 'cross'
  | 'minus'
  | 'plus'
  | 'zigzag'
  | 'clock'
  | 'gear'
  | 'arrow-up'
  | 'arrow-down'
  | 'arrow-right'
  | 'chevron-left'
  | 'chevron-right'
  | 'dot'
  | 'info'
  | 'play'
  | 'stop'
  | 'reverse'
  | 'mirror'
  | 'infinity'
  | 'sun'
  | 'moon';

/**
 * A piece of a line of text that carries icons (see iconRuns): words, or an icon with the word
 * after it (its space included), so a line never breaks between the two.
 */
export type IconRun = { text: string } | { icon: IconName; word: string };
