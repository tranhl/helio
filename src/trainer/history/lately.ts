/**
 * How slow each chord has been lately, and the pick that goes by it: Practice brings up the
 * slowest chords most.
 *
 * A chord's chance of coming up is its change time squared, so one that takes twice as long comes
 * up four times as often as another. Squared, two chords of eight that take three times as long
 * get about half a run, and the quick ones still turn up. Unsquared they'd get two fifths; cubed,
 * a run of 32 would leave out about one of the others.
 */
import { median } from '../../common/audio/buzz.ts';
import { changeTime } from './history.ts';
import type { Result } from '../attempt.types.ts';
import type { Lately, LatelyById, RunSoFar } from './lately.types.ts';

/** A chord's change time is the middle of this many, its last: one long pause doesn't make it slow, and it's let go once it's quick. */
const LAST = 5;
/** A chord that wasn't played last time counts as this many times as slow, until it is. */
const MISSED = 2;
/** Change times under this (seconds) count as this: no chord is so quick that it never comes up. */
const QUICKEST = 0.5;
/** A chord is slow when it takes this many times as long as the player's middle chord. */
const SLOW = 1.5;

/** The results of a chord that was played, right away or late. */
const PLAYED: ReadonlySet<Result> = new Set<Result>(['correct', 'slow']);

/** How each chord has gone lately, from the runs, oldest first. */
export function lately(runs: readonly RunSoFar[]): LatelyById {
  const times = new Map<string, number[]>();
  const missed = new Map<string, boolean>();
  for (const run of runs.toReversed()) {
    for (let i = run.chords.length - 1; i >= 0; i--) {
      const id = run.chords[i];
      const result = run.results[i];
      if (!result) continue;
      if (!missed.has(id)) missed.set(id, !PLAYED.has(result));
      const last = times.get(id) ?? [];
      const time = changeTime(run, result, run.times[i]);
      if (time !== null && last.length < LAST) times.set(id, [...last, time]);
    }
  }
  return new Map([...missed].map(([id, miss]) => [id, { seconds: middle(times.get(id) ?? []), missed: miss }]));
}

const middle = (values: number[]) => (values.length ? median(values) : null);

/**
 * How slow a chord counts as, in seconds: its change time, more if it was missed last time.
 * @param untimed the change time of a chord that has none
 */
export function slowness(one: Lately | undefined, untimed: number): number {
  return Math.max(QUICKEST, one?.seconds ?? untimed) * (one?.missed ? MISSED : 1);
}

/** Whether `seconds` is slow for this player, beside the change times of all their chords. */
export function isSlow(seconds: number | null, all: LatelyById): boolean {
  const typical = middle([...all.values()].flatMap((one) => one.seconds ?? []));
  return seconds !== null && typical !== null && seconds > SLOW * typical;
}

/**
 * Picks the next chord: the slower, the likelier. A chord never timed counts as slow as the
 * slowest, so that it soon is.
 * @param recent chords shown most recently, oldest first; the last one or two are skipped
 *               so a slow chord comes back after a short gap rather than immediately
 */
export function pickSlow(pool: string[], all: LatelyById, recent: string[], random = Math.random): string | null {
  if (pool.length < 2) return pool[0] ?? null;
  const gap = pool.length >= 5 ? 2 : 1;
  const avoid = new Set(recent.slice(-gap));
  const candidates = pool.filter((id) => !avoid.has(id));
  const choices = candidates.length ? candidates : pool;
  const slowest = Math.max(...pool.map((id) => all.get(id)?.seconds ?? 0));
  const weights = choices.map((id) => slowness(all.get(id), slowest) ** 2);
  let r = random() * weights.reduce((a, b) => a + b, 0);
  for (let i = 0; i < choices.length; i++) {
    r -= weights[i];
    if (r < 0) return choices[i];
  }
  return choices[choices.length - 1];
}
