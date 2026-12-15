/**
 * A run just started on a touch screen, a phone or tablet likely propped up out of reach: its
 * stage is scrolled wholly into view if it isn't, in the middle of the screen (so its shadow shows
 * too). With a mouse the page stays where the player left it.
 */
export function showWhole(stage: HTMLElement): void {
  if (!matchMedia('(pointer: coarse)').matches) return;
  const { top, bottom, height } = stage.getBoundingClientRect();
  if (top >= 0 && bottom <= innerHeight) return;
  stage.scrollIntoView({
    block: height > innerHeight ? 'start' : 'center',
    behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
  });
}

/**
 * Where a view that scrolls sideways is scrolled to keep a stretch of what it holds in sight, with
 * `margin` either side where there's room: `scroll` is how far it's scrolled, `room` how wide it
 * shows, and `from` and `to` the stretch's ends, measured as `scroll` is. Null while the stretch
 * and its margins are in sight; otherwise the least move that brings them in, so the view moves
 * on with the stretch as it moves along. A stretch wider than the view is shown from its start.
 */
export function followTo(scroll: number, room: number, from: number, to: number, margin: number): number | null {
  const beside = Math.max(0, Math.min(margin, (room - (to - from)) / 2));
  const [start, end] = [from - beside, to + beside];
  if (start >= scroll && end <= scroll + room) return null;
  if (end - start > room) return start;
  return end > scroll + room ? end - room : start;
}
