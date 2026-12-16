/** What the drills-*.spec.ts files share: the note in the box on the stage's tab, as the player sees it. */
import type { Page } from '@playwright/test';

/**
 * The note in the box on the stage's tab, as the player sees it: its title, the note whose middle is the box's, on the tab's line; none while the
 * tab slides between notes, or with no box, once a run is over.
 */
export const boxed = (page: Page) =>
  page.evaluate(() => {
    const middle = (el: Element) => {
      const box = el.getBoundingClientRect();
      return { x: box.left + box.width / 2, y: box.top + box.height / 2 };
    };
    const box = document.querySelector('#drillsTab .tab-box');
    if (!box?.checkVisibility()) return '';
    const [at, line] = [middle(box), middle(document.querySelector('#drillsTab .tab-line')!)];
    if (Math.abs(at.x - line.x) >= 1) return 'the box off the line';
    const note = [...document.querySelectorAll('#drillsTab .tab-note')].find((each) => Math.abs(middle(each).x - at.x) < 1 && Math.abs(middle(each).y - at.y) < 1);
    return note?.getAttribute('title') ?? '';
  });
