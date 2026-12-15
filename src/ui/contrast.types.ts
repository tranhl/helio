/** A colour variable in base.css, named without its leading dashes: 'surface-2' for --surface-2. */
export type Token = string;

/** A translucent variable laid over an opaque one, as the page paints it. */
export interface Tint {
  tint: Token;
  over: Token;
}

/**
 * A colour pair the palette holds in both themes: ink on its ground, at least `floor` to 1 by
 * WCAG 2. Text needs 4.5, a mark or a line 3.
 */
export interface Pair {
  ink: Token;
  ground: Token | Tint;
  floor: 4.5 | 3;
  /** Where the pair is used. */
  why: string;
}

/** A theme's variables as base.css writes them, by name without the dashes. */
export type Palette = Record<Token, string>;

/** An sRGB colour, each channel 0 to 255, alpha 0 to 1. */
export interface Rgba {
  r: number;
  g: number;
  b: number;
  a: number;
}
