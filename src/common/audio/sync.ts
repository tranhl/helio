/**
 * Drawing in time with what's heard. Sounds are scheduled on the audio clock
 * (AudioContext.currentTime) and reach the ear the output's latency later; a frame drawn now
 * reaches the screen at the next refresh, and stays there until the one after. So each frame is
 * drawn for the sound heard halfway through its time on screen: anything drawn to a schedule of
 * sounds (a count-in, the beat, the note due) changes on the refresh nearest the sound, within
 * half a refresh of it (4 ms at 120 Hz, 8 ms at 60 Hz).
 *
 * The app has one animation loop, running while anything draws (see eachFrame).
 */
import { audioContext } from './audio.svelte.ts';

const draws = new Set<(heard: number | null) => void>();
let request = 0;
let lastFrame: number | null = null;
const gaps: number[] = []; // the latest gaps between frames, ms
let refresh = 1000 / 60; // ms between screen refreshes: the middle of the latest gaps

/**
 * Calls `draw` every animation frame, until the function returned is called, with the
 * audio-clock time of the sound heard while that frame is on screen: compare it with when a
 * sound was scheduled. Null before the audio has started.
 */
export function eachFrame(draw: (heard: number | null) => void): () => void {
  draws.add(draw);
  request ||= requestAnimationFrame(frame);
  return () => {
    draws.delete(draw);
    if (draws.size) return;
    cancelAnimationFrame(request);
    request = 0;
    lastFrame = null;
  };
}

function frame(time: number) {
  request = requestAnimationFrame(frame);
  if (lastFrame !== null) measure(time - lastFrame);
  lastFrame = time;
  const ctx = audioContext();
  // On screen from the next refresh until the one after.
  const heard = ctx ? heardAt(ctx, time + 1.5 * refresh) : null;
  for (const draw of draws) draw(heard);
}

/** The refresh rate, from the gaps between frames; a gap from a frame dropped, or a tab hidden, is passed over. */
function measure(gap: number) {
  if (gap <= 0 || gap > 4 * refresh) return;
  gaps.push(gap);
  if (gaps.length > 30) gaps.shift();
  const sorted = [...gaps].sort((a, b) => a - b);
  refresh = sorted[Math.floor(sorted.length / 2)];
}

/** The audio-clock time of the sound heard at `at` (ms, on performance.now()'s clock). */
function heardAt(ctx: AudioContext, at: number): number {
  const stamp = ctx.getOutputTimestamp?.();
  // The output's own word on when a sample reaches the speakers, once it has played one.
  if (ctx.state === 'running' && stamp?.contextTime && stamp.performanceTime) return stamp.contextTime + (at - stamp.performanceTime) / 1000;
  return ctx.currentTime - (ctx.outputLatency || ctx.baseLatency || 0) + (ctx.state === 'running' ? (at - performance.now()) / 1000 : 0);
}
