/**
 * Learns the string ear's weights (WEIGHTS in src/common/audio/string-ear.ts) and prints them, to
 * be pasted in: how much likelier each level of a string's own partial is when the string rings
 * than when it doesn't.
 *
 *   npm run fuzz:learn                  from 20,000 strums
 *   npm run fuzz:learn -- --strums 2000
 *
 * It counts levels over random strums of every chord, half of them with one string left out or
 * deadened, none of them strums the fuzzer plays. To weigh a change to the guitar (any-guitar.ts)
 * or to how levels are read (partials.ts), learn again, then run npm run fuzz.
 */
import { parseArgs } from 'node:util';
import { WEIGHT_ROWS, WEIGHT_STEPS } from '../../src/common/audio/string-ear.ts';
import { acrossCores } from './cores.ts';
import type { Levels } from './fuzz.types.ts';

/** The furthest a weight may go: however clear a level, the mic or the model may be wrong. */
const MOST = 4;
/** Added to every count, so that a level seen a handful of times proves little. */
const BARELY_SEEN = 2;

const { values } = parseArgs({ options: { strums: { type: 'string', default: '20000' } } });
const strums = Number(values.strums);
const none = () => Array.from({ length: WEIGHT_ROWS }, () => new Array<number>(WEIGHT_STEPS).fill(0));
const total: Levels = { ringing: none(), silent: none() };
await acrossCores<number, Levels>(new URL('./learn-worker.ts', import.meta.url), strums, (counted) => {
  for (const which of ['ringing', 'silent'] as const) {
    counted[which].forEach((row, r) => row.forEach((count, step) => (total[which][r][step] += count)));
  }
});

const share = (row: number[], step: number) => (row[step] + BARELY_SEEN) / (row.reduce((a, b) => a + b, 0) + BARELY_SEEN * WEIGHT_STEPS);
const weights = total.ringing.map((ringing, r) => {
  let least = -MOST; // a louder partial never counts for less
  return ringing.map((_, step) => {
    const likelier = Math.log(share(ringing, step) / share(total.silent[r], step));
    least = Math.max(least, Math.min(MOST, likelier));
    return Number(least.toFixed(2));
  });
});
console.info(`From ${strums} strums:\n\nconst WEIGHTS = [\n${weights.map((row) => `  [${row.join(', ')}],`).join('\n')}\n];`);
