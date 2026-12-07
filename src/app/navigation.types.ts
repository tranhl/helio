import type { LessonId, PathId } from '../learn/learn.types.ts';

/** A view in the menu at the top left. 'today' and 'drills' are in dev only (see env.ts). */
export type MenuView = 'today' | 'drills' | 'trainer' | 'rhythm' | 'learn';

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
