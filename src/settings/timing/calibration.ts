/**
 * Setting the timing offset by playing: how much later than the browser reports a note played
 * on the click reaches the app (see common/audio/latency.ts). The metronome plays, the player
 * picks a note on every click, and the offset follows where the picks land, the way a rhythm
 * game has its player tap along to set its audio offset.
 *
 * This takes the player's own lean for latency: people tapping to a click land a few tens of
 * milliseconds ahead of it, more so without training (the negative mean asynchrony, Repp 2005).
 * That is the point of it. An offset set this way makes playing as the player plays read as on
 * the click.
 */
import { OFFSET_MAX, OFFSET_MIN } from '../settings.ts';

/** The tempo of a calibration, and the clicks it plays before it stops by itself. */
export const CALIBRATION_BPM = 80;
export const CALIBRATION_CLICKS = 32;

/**
 * Seconds ahead of its click a pick may be and still be that click's. Latency only ever makes
 * a pick late, so the rest of the beat is behind the click: a pick up to 600 ms late, as through
 * wireless headphones, is still paired with the click it was played on.
 */
const EARLY = 0.15;
const ENOUGH = 4; // picks heard before the offset moves: the first few find the beat
const LATEST = 12; // picks the offset goes by, the newest: it settles, and still follows the player

const median = (values: number[]): number => {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = sorted.length >> 1;
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
};

/** An offset the bar can show: a whole number of milliseconds, within its ends. */
export const clampOffset = (seconds: number): number => Math.min(OFFSET_MAX, Math.max(OFFSET_MIN, Math.round(seconds * 1000) / 1000));

/** How far along the bar an offset is, 0 to 1. */
export const barPosition = (seconds: number): number => (clampOffset(seconds) - OFFSET_MIN) / (OFFSET_MAX - OFFSET_MIN);

/**
 * How far from its click each click's pick was, in seconds, in the order played: the first pick
 * heard from EARLY before the click to EARLY before the next. Clicks with no pick are left out.
 * `heard` is when each pick began, in seconds from the first click, by the latency the browser reports.
 */
export function pickOffsets(heard: number[], beat: number, clicks = CALIBRATION_CLICKS): number[] {
  const offsets: number[] = [];
  for (let click = 0; click < clicks; click++) {
    const from = click * beat - EARLY;
    const pick = heard.filter((at) => at >= from && at < from + beat).sort((a, b) => a - b)[0];
    if (pick !== undefined) offsets.push(pick - click * beat);
  }
  return offsets;
}

/**
 * The offset the picks so far give: the middle of the newest twelve, so that one pick fumbled,
 * or a string brushed between clicks, doesn't move it. Null until there are four.
 */
export function offsetFromPicks(heard: number[], beat: number): number | null {
  const offsets = pickOffsets(heard, beat);
  return offsets.length < ENOUGH ? null : clampOffset(median(offsets.slice(-LATEST)));
}
