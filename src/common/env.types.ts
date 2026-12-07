/** The app's environments and feature flags (see env.ts). */

/** Where the app runs: `dev` on the dev server (and in the tests), `prod` on the site built for GitHub Pages. */
export type Env = 'dev' | 'prod';

/** A feature that is on in some environments only. */
export type Flag = 'audioDiagnostics' | 'noteTiming' | 'today' | 'drills';
