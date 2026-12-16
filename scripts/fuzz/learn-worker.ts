/** One core's share of learning the weights: counts how loud strings' own partials read, for strings that ring and strings that don't. */
import { parentPort, workerData } from 'node:worker_threads';
import { CHORD_MAP } from '../../src/common/chords/chords.ts';
import { anyGuitar, SAMPLE_RATE, STRIKE, strumAny } from '../../src/common/audio/testing/any-guitar.ts';
import { framesOf } from '../../src/common/audio/testing/frames.ts';
import { mulberry32 } from '../../src/common/audio/testing/synth.ts';
import { ownPartials } from '../../src/common/audio/partials.ts';
import { WEIGHT_ROWS, WEIGHT_STEPS, weightRow, weightStep } from '../../src/common/audio/string-ear.ts';
import { seedOf } from './cases.ts';
import type { Mistake } from '../../src/common/audio/testing/any-guitar.types.ts';
import type { Levels, Share } from './fuzz.types.ts';

/** Levels are read from this long after the strum (seconds), then a few times as it dies away. */
const FROM = 0.42;
const APART = 0.28;

const { work: strums, index, of } = workerData as Share<number>;
const chords = [...CHORD_MAP.values()];
const none = () => Array.from({ length: WEIGHT_ROWS }, () => new Array<number>(WEIGHT_STEPS).fill(0));
const levels: Levels = { ringing: none(), silent: none() };

for (let i = index; i < strums; i += of) {
  const seed = seedOf(`learn ${i}`);
  const random = mulberry32(seed);
  const pick = <T,>(from: T[]): T => from[Math.floor(random() * from.length)];
  const { frets } = pick(chords);
  const string = pick(frets.flatMap((fret, s) => (fret < 0 ? [] : [s])));
  const mistake: Mistake | null = random() < 0.5 ? null : { kind: random() < 0.7 ? 'silent' : 'deadened', string };
  const own = ownPartials(frets);
  let next = FROM;
  for (const { end, partials } of framesOf(strumAny(frets, anyGuitar(random), mistake, seed), SAMPLE_RATE)) {
    if (!partials || end - STRIKE < next) continue;
    next += APART;
    for (const one of own) {
      const counts = mistake && one.string === string ? levels.silent : levels.ringing;
      for (const partial of one.partials) counts[weightRow(partial.h)][weightStep(partials.at(partial))]++;
    }
  }
}
parentPort?.postMessage(levels);
