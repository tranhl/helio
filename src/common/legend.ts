/** Where a legend's popover goes (see Legend.svelte). */
import type { Edges, Placement, Size } from './legend.types.ts';

/** px kept clear between the popover and the screen's edge (the popover's max-width in key.css keeps it too). */
export const EDGE = 8;
/** px between the button and the popover. */
export const GAP = 6;

/**
 * Under the button, or over it when it doesn't fit under and there's more room over. Its right
 * edge lines up with the button's, unless that would put it off screen: then it slides only as far
 * as it must. It's never taller than the room on its side; a taller one scrolls.
 */
export function placePopover(button: Edges, popover: Size, screen: Size): Placement {
  const left = Math.max(EDGE, Math.min(button.right - popover.width, screen.width - EDGE - popover.width));
  const below = screen.height - button.bottom - GAP - EDGE;
  const above = button.top - GAP - EDGE;
  if (popover.height <= below || below >= above) return { top: button.bottom + GAP, left, maxHeight: below };
  return { top: button.top - GAP - Math.min(popover.height, above), left, maxHeight: above };
}
