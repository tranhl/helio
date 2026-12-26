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
import type { ClickPick, Sound } from './calibration.types.ts';

/** The tempo of a calibration, and the clicks it plays before it stops by itself. */
export const CALIBRATION_BPM = 80;
export const CALIBRATION_CLICKS = 32;

/**
 * Seconds ahead of its click a pick may be and still be that click's. Latency only ever makes
 * a pick late, so the rest of the beat is behind the click: a pick up to 600 ms late, as through
 * wireless headphones, is still paired with the click it was played on.
 */
const EARLY = 0.15;
/**
 * A sound under this share of the loud picks' level is not a pick, and the loud picks' level is
 * the one this share of the picks are under. A third is 9.5 dB: picks from a quarter as hard to
 * full all stayed in, in the simulations this was set by, and most stray sounds went.
 */
const QUIET = 1 / 3;
const LOUD = 0.75;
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
 * How far from its click each click's pick was, in seconds, in the order played. Clicks with no
 * pick are left out.
 *
 * A click's pick is the loudest sound from EARLY before it to EARLY before the next, the first
 * where two are as loud. It was the first sound, until a player who sets the pick on the string
 * ahead of the beat had every click taken by that and offsets under zero (2026-12-21): of two
 * sounds close together the smaller is no onset, which is the local-maximum rule of onset
 * detection's peak picking (Bello et al. 2005; Böck, Krebs and Schedl 2012).
 *
 * Then a click whose loudest sound is far under the loud picks has none: it was missed, and
 * something else was heard in its place. The floor goes by the picks themselves, as a tapping
 * study's onsets go by a threshold relative to the recording (Anglada-Tort, Harrison and Jacoby
 * 2022), since how loud a pick is depends on the guitar, the microphone and the room.
 */
export function pickOffsets(heard: Sound[], beat: number, clicks = CALIBRATION_CLICKS): number[] {
  const picks: ClickPick[] = [];
  for (let click = 0; click < clicks; click++) {
    const from = click * beat - EARLY;
    const within = heard.filter((sound) => sound.at >= from && sound.at < from + beat).sort((a, b) => a.at - b.at);
    if (within.length) picks.push({ click, sound: within.reduce((loudest, sound) => (sound.level > loudest.level ? sound : loudest)) });
  }
  const levels = picks.map((pick) => pick.sound.level).sort((a, b) => a - b);
  const floor = QUIET * levels[Math.min(levels.length - 1, Math.floor(LOUD * levels.length))];
  return picks.filter((pick) => pick.sound.level >= floor).map((pick) => pick.sound.at - pick.click * beat);
}

/**
 * The offset the sounds heard so far give: the middle of the newest twelve picks, so that one
 * pick fumbled, or a click missed with a sound as loud as a pick near it, doesn't move it. Null
 * until there are four.
 */
export function offsetFromPicks(heard: Sound[], beat: number): number | null {
  const offsets = pickOffsets(heard, beat);
  return offsets.length < ENOUGH ? null : clampOffset(median(offsets.slice(-LATEST)));
}
