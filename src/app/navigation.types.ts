import type { LessonId, PathId } from '../learn/learn.types.ts';

/** A view in the menu at the top left. 'today', 'drills' and 'timing' (the Note timing prototype) are in dev only (see env.ts). */
export type MenuView = 'today' | 'drills' | 'trainer' | 'rhythm' | 'learn' | 'timing';

/** A view that can be on show: one in the menu, or the tuner. */
export type View = MenuView | 'tuner';

/** What to show with a view (see Navigation.show). */
export interface ShowOptions {
  /** In Learn, the lesson to open, or null for the path. */
  lesson?: LessonId | null;
  /** In Learn with no lesson, the path to show; left out, the one shown last. */
  path?: PathId;
  /** Whether the address follows. */
  updateHash?: boolean;
}
