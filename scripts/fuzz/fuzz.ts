/**
 * Looks for what the chord judge gets wrong: plays it tens of thousands of strums on random
 * guitars, through random mics in random rooms, some with a mistake, and says which right chords
 * it turned down and which mistakes it let past. See docs/tests.md.
 *
 *   npm run fuzz                                    every chord, every string (about 45,000 strums)
 *   npm run fuzz -- --every 10                      one strum in ten, for a quick look
 *   npm run fuzz -- --chords Em,G --kinds right     only these chords, only played right
 *   npm run fuzz -- --level strict                  judged as on another strictness
 *   npm run fuzz -- --save outcomes.jsonl           every outcome, a line each, to look into
 *   npm run fuzz -- --replay Em:right:12            one strum, frame by frame
 *   npm run fuzz -- --replay Em:right:12 --simplify the same, on the plainest guitar it goes wrong on
 *   npm run fuzz -- --replay Em:right:12 --wav a.wav    the same, saved to listen to
 */
import { writeFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { STRICTNESS } from '../../src/common/audio/chroma.ts';
import { SAMPLE_RATE } from '../../src/common/audio/testing/any-guitar.ts';
import { writeWav } from '../../src/common/audio/wav.ts';
import { caseOf, idsOf, KINDS } from './cases.ts';
import { acrossCores } from './cores.ts';
import { soundOf } from './play.ts';
import { replay } from './replay.ts';
import { report } from './report.ts';
import type { StrictnessName } from '../../src/common/audio/chroma.types.ts';
import type { Outcome, Plan } from './fuzz.types.ts';

const { values } = parseArgs({
  options: {
    chords: { type: 'string', default: '' },
    kinds: { type: 'string', default: '' },
    every: { type: 'string', default: '1' },
    level: { type: 'string', default: 'normal' },
    save: { type: 'string' },
    replay: { type: 'string' },
    simplify: { type: 'boolean', default: false },
    wav: { type: 'string' },
  },
});
const listed = (text: string) => text.split(',').filter(Boolean);
const isLevel = (name: string): name is StrictnessName => name in STRICTNESS;

if (!isLevel(values.level)) throw new Error(`--level is one of ${Object.keys(STRICTNESS).join(', ')}.`);
const { level } = values;

if (values.replay) {
  const knobs = replay(values.replay, level, values.simplify);
  if (values.wav) writeFileSync(values.wav, new Uint8Array(writeWav({ sampleRate: SAMPLE_RATE, channels: [soundOf(caseOf(values.replay), knobs)] })));
} else {
  const kinds = values.kinds ? KINDS.filter((kind) => listed(values.kinds).includes(kind)) : KINDS;
  const plan: Plan = { chords: listed(values.chords), kinds, every: Math.max(1, Number(values.every) || 1), level };
  const total = idsOf(plan).length;
  const started = Date.now();
  const outcomes: Outcome[] = [];
  await acrossCores<Plan, Outcome>(new URL('./worker.ts', import.meta.url), plan, (outcome) => {
    outcomes.push(outcome);
    if (process.stderr.isTTY && outcomes.length % 100 === 0) process.stderr.write(`\r${outcomes.length} of ${total} strums`);
  });
  if (process.stderr.isTTY) process.stderr.write('\r\x1b[K');
  outcomes.sort((a, b) => a.id.localeCompare(b.id));
  if (values.save) writeFileSync(values.save, outcomes.map((o) => `${JSON.stringify(o)}\n`).join(''));
  report(outcomes);
  console.info(`\nTook ${Math.round((Date.now() - started) / 1000)} s.`);
}
