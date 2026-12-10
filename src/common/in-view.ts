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
