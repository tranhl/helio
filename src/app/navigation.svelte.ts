/**
 * Which view is on show: 'trainer' (Chords), 'rhythm', 'learn' or, in dev, 'today', 'drills' and
 * 'timing', switched from the menu at the top left, or 'tuner', opened and closed by its button at
 * the top right; or by the address (#today, #drills, #rhythm, #learn, #timing, #tuner). In Learn, `lesson` is the lesson open
 * (#learn/barre-basics, #learn/two-strings, …), or null for the path that leads to them.
 */
import { isLesson, isPath, LESSONS, PATHS, stopLessons } from '../learn/lessons.ts';
import { enabled } from '../common/env.ts';
import { drills } from '../drills/drills.svelte.ts';
import { live } from '../trainer/live.svelte.ts';
import { noteTiming } from '../lab/note-timing.svelte.ts';
import { rhythm } from '../rhythm/rhythm.svelte.ts';
import { today } from '../today/today.svelte.ts';
import { trainer } from '../trainer/trainer.svelte.ts';
import { tuner } from '../tuner/tuner.svelte.ts';
import type { LessonId, PathId } from '../learn/learn.types.ts';
import type { MenuView, ShowOptions, View } from './navigation.types.ts';

/** The views in the menu. */
export const VIEWS: readonly MenuView[] = [
  ...(enabled('today') ? (['today'] as const) : []),
  ...(enabled('drills') ? (['drills'] as const) : []),
  'trainer',
  'rhythm',
  'learn',
  ...(enabled('noteTiming') ? (['timing'] as const) : []),
];

function fromHash(): { view: View; lesson: LessonId | null; path: PathId | undefined } {
  const [view, page] = location.hash.slice(1).split('/');
  if (view === 'learn') return { view, lesson: isLesson(page) ? page : null, path: isPath(page) ? page : isLesson(page) ? undefined : 'barre-chords' };
  const known = view === 'tuner' || view === 'rhythm' || ((view === 'timing' || view === 'today' || view === 'drills') && VIEWS.includes(view));
  return { view: known ? view : 'trainer', lesson: null, path: undefined };
}

function hashOf(view: View, lesson: LessonId | null, path: PathId): string {
  if (view === 'trainer') return location.pathname + location.search;
  if (view !== 'learn') return `#${view}`;
  return lesson ? `#learn/${lesson}` : PATHS[path].href;
}

class Navigation {
  view = $state<View>('trainer');
  /** The menu's view: the one on show, or with the tuner open, the one it goes back to. */
  menuView = $state<MenuView>('trainer');
  lesson = $state<LessonId | null>(null);
  /** The Learn path on show, or the one the lesson open is on. */
  path = $state<PathId>('barre-chords');
  #lessonBefore: LessonId | null = null; // the lesson open when the tuner was

  /** Shows a view (and in Learn, a lesson or the path), stopping any run in the one left. */
  show(next: View, { lesson = null, path, updateHash = true }: ShowOptions = {}) {
    if (next !== 'trainer' && trainer.running) trainer.stop('Stopped: switched views.');
    if (next !== 'rhythm') rhythm.stop('Stopped: switched views.');
    if (next !== 'timing') noteTiming.stop('Stopped: switched views.');
    if (next !== 'drills') drills.stop('Stopped: switched views.');
    if (next !== 'today') today.stop('Stopped: switched views.');
    else today.refresh();
    stopLessons('Stopped: switched views.', next === 'learn' ? lesson : null);
    // A lesson opened afresh starts from the top; one the tuner was opened over carries on.
    const back = this.view === 'tuner' && this.#lessonBefore === lesson;
    if (next === 'learn' && lesson && this.lesson !== lesson && !back) LESSONS[lesson].open?.();
    this.view = next;
    this.lesson = next === 'learn' ? lesson : null;
    if (lesson) this.path = LESSONS[lesson].path;
    else if (path) this.path = path;
    if (next !== 'tuner') this.menuView = next;
    if (updateHash) history.replaceState(null, '', hashOf(next, this.lesson, this.path));
    if (next === 'tuner') tuner.reset();
    else live.refresh();
  }

  /** Opens the tuner, or closes it back to the view it was opened from. */
  toggleTuner() {
    if (this.view === 'tuner') this.show(this.menuView, { lesson: this.#lessonBefore });
    else {
      this.#lessonBefore = this.lesson;
      this.show('tuner');
    }
  }

  /** Follows the address: on load, and when it changes. */
  followHash() {
    const { view, lesson, path } = fromHash();
    this.show(view, { lesson, path, updateHash: false });
  }
}

export const navigation = new Navigation();
