/**
 * Where the app runs, and the features switched on there. `npm run dev` (which the tests use
 * too) is dev; `npm run build`, the site GitHub Pages serves, is prod. A feature still being
 * tried out is flagged on in dev only, so it never reaches the published site.
 */
import type { Env, Flag } from './env.types.ts';

export const ENV: Env = import.meta.env.MODE === 'production' ? 'prod' : 'dev';

const FLAGS: Record<Flag, readonly Env[]> = {
  /** Audio problems logged to the console, and what the page plays recorded (see audio/diagnostics.ts). */
  audioDiagnostics: ['dev'],
  /** The Note timing view: single notes timed against a click, to try out the daily plan's exercises. */
  noteTiming: ['dev'],
  /** The Today view: the daily plan, its exercises, and the contributions grid. */
  today: ['dev'],
  /** The Drills view: the spider walk on its own, on Today's tempo ladder. */
  drills: ['dev'],
};

/** Whether a feature is on in this environment. */
export const enabled = (flag: Flag): boolean => FLAGS[flag].includes(ENV);
