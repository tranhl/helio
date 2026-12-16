/**
 * The colour pairs both themes hold, and the WCAG 2 contrast arithmetic that checks them against
 * the palettes in base.css (contrast.test.ts).
 */
import type { Pair, Palette, Rgba, Tint, Token } from './contrast.types.ts';

const GROUNDS: Token[] = ['bg', 'surface', 'surface-2', 'surface-3'];

/** `ink` on each of `grounds`, for one reason. */
const on = (ink: Token, grounds: (Token | Tint)[], floor: Pair['floor'], why: string): Pair[] =>
  grounds.map((ground) => ({ ink, ground, floor, why }));

/*
 * Left out on purpose: --border hairlines (a control is known by its label), the yellow
 * --accent-fill block against the light page (known by its gold edge and its ink), and the far dots
 * in today/run-notes.css, mixed with color-mix to recede.
 */
export const PAIRS: Pair[] = [
  // Text.
  ...on('text', GROUNDS, 4.5, 'body text, headings and values'),
  ...on('muted', GROUNDS, 4.5, 'labels, hints and a dimmed note'),
  ...on('faint', ['bg', 'surface', 'surface-2'], 4.5, 'counts, captions and chart labels'),
  ...on('accent', ['bg', 'surface', 'surface-2'], 4.5, "the accent as text: what's next, a buzzy or slow chord"),
  ...on('good', ['bg', 'surface', 'surface-2'], 4.5, 'done, in tune, a clean chord'),
  ...on('bad', ['bg', 'surface', 'surface-2'], 4.5, 'errors and misses'),
  ...on('accent-ink', ['accent-fill'], 4.5, 'a primary button, a pressed or current block, a label'),
  ...on('signal-ink', ['accent', 'good', 'bad', 'info'], 4.5, 'a graded block: strum, note, verdict (--grade is one of these)'),
  ...on('bg', ['accent', 'good', 'bad'], 4.5, "a root, done or wrong dot's number, inked as the plain dot's"),
  ...on('bg', ['text'], 4.5, 'an inverse block: a pressed chip, a hovered button, a tooltip'),
  ...on('surface-3', ['text'], 4.5, "an inverse block's second line"),
  ...on('text', [{ tint: 'accent-soft', over: 'bg' }], 4.5, 'the tone alert'),
  ...on('accent', [{ tint: 'accent-soft', over: 'bg' }], 4.5, "the tone alert's icon"),
  ...on('accent', [{ tint: 'accent-soft', over: 'surface' }], 4.5, 'a buzzy or slow verdict on the stage'),
  ...on('good', [{ tint: 'good-soft', over: 'surface' }], 4.5, "a clean verdict on the stage, the tuner's in-tune zone"),
  ...on('muted', [{ tint: 'good-soft', over: 'surface' }], 4.5, "a clean verdict's time on the stage"),
  ...on('bad', [{ tint: 'bad-soft', over: 'surface' }], 4.5, 'a wrong verdict on the stage'),

  // Marks and lines.
  ...on('faint', ['surface-3'], 3, 'a level in an empty meter'),
  ...on('accent', ['surface-3'], 3, 'progress on an empty track'),
  ...on('good', ['surface-3'], 3, 'a done bar beside the empty ones'),
  ...on('bad', ['surface-3'], 3, 'a wrong tick beside the empty ones'),
  ...on('info', GROUNDS, 3, 'a close strum'),
  ...on('border-strong', GROUNDS, 3, "a dialog's edge, a hovered control's"),
  ...on('faint', [{ tint: 'accent-soft', over: 'surface' }], 3, "the string through a neck's hand span"),
  ...on('accent', [{ tint: 'good-soft', over: 'surface' }], 3, "the tuner's needle in the in-tune zone"),
];

/** Both palettes in base.css: dark from :root, light from :root[data-theme='light'] over it. */
export function themes(css: string): { dark: Palette; light: Palette } {
  const bare = css.replace(/\/\*[\s\S]*?\*\//g, '');
  const dark = variables(block(bare, ':root'));
  return { dark, light: { ...dark, ...variables(block(bare, ":root[data-theme='light']")) } };
}

function block(css: string, selector: string): string {
  const start = css.indexOf(`${selector} {`);
  if (start < 0) throw new Error(`no ${selector} block`);
  const open = start + selector.length + 2;
  return css.slice(open, css.indexOf('}', open));
}

function variables(block: string): Palette {
  return Object.fromEntries([...block.matchAll(/--([a-z0-9-]+)\s*:\s*([^;]+);/g)].map(([, name, value]) => [name, value.trim()]));
}

/** The ground's name, as a test names the pair. */
export const groundName = (ground: Token | Tint): string => (typeof ground === 'string' ? ground : `${ground.tint} over ${ground.over}`);

/** The pair's contrast in `palette`: the ink, laid over the ground if it's see-through, against the ground. */
export function ratio(palette: Palette, pair: Pair): number {
  const ground = typeof pair.ground === 'string' ? opaque(palette, pair.ground) : over(colour(palette, pair.ground.tint), opaque(palette, pair.ground.over));
  const [light, dark] = [luminance(over(colour(palette, pair.ink), ground)), luminance(ground)].sort((a, b) => b - a);
  return (light + 0.05) / (dark + 0.05);
}

function colour(palette: Palette, token: Token): Rgba {
  const value = palette[token];
  if (value === undefined) throw new Error(`base.css has no --${token}`);
  const hex = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(value);
  if (hex) return { r: parseInt(hex[1], 16), g: parseInt(hex[2], 16), b: parseInt(hex[3], 16), a: 1 };
  const rgba = /^rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)\s*(?:,\s*([\d.]+)\s*)?\)$/.exec(value);
  if (rgba) return { r: Number(rgba[1]), g: Number(rgba[2]), b: Number(rgba[3]), a: rgba[4] === undefined ? 1 : Number(rgba[4]) };
  throw new Error(`--${token} is not a #rrggbb or rgba() colour: ${value}`);
}

/** A ground has to be opaque: a see-through one is only a colour once it's laid over another. */
function opaque(palette: Palette, token: Token): Rgba {
  const ground = colour(palette, token);
  if (ground.a < 1) throw new Error(`--${token} is see-through: name the ground it's laid over`);
  return ground;
}

function over(top: Rgba, under: Rgba): Rgba {
  const mix = (t: number, u: number) => t * top.a + u * (1 - top.a);
  return { r: mix(top.r, under.r), g: mix(top.g, under.g), b: mix(top.b, under.b), a: 1 };
}

/** WCAG 2 relative luminance. */
function luminance({ r, g, b }: Rgba): number {
  const linear = (channel: number) => {
    const c = channel / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b);
}
