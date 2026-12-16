/** One strum up close: what the judge made of it frame by frame, and what about the guitar makes it go wrong. */
import { PLAIN } from '../../src/common/audio/testing/any-guitar.ts';
import { caseOf, guitarOf, STRINGS, TEMPLATES } from './cases.ts';
import { failureOf, play } from './play.ts';
import type { StrictnessName } from '../../src/common/audio/chroma.types.ts';
import type { Knobs } from '../../src/common/audio/testing/any-guitar.types.ts';
import type { Case, Simplified } from './fuzz.types.ts';

const names = (strings: number[]) => strings.map((s) => STRINGS[s]).join(' ');
const tidy = (knobs: Knobs) => Object.fromEntries(Object.entries(knobs).map(([k, v]) => [k, typeof v === 'number' ? Number(v.toPrecision(3)) : v]));

/**
 * Makes the guitar as plain as it can be while the judge still goes wrong the same way: one
 * number at a time goes to what it is on a plain guitar, or else half the way there, over and
 * over until none can.
 */
function simplify(one: Case, level: StrictnessName, from: Knobs): Simplified {
  const failure = failureOf(one, play(one, level, from));
  const stillFails = (knobs: Knobs) => failureOf(one, play(one, level, knobs)) === failure;
  let knobs = from;
  const keys = Object.keys(PLAIN) as (keyof Knobs)[];
  for (let changed = true, round = 0; changed && round < 6; round++) {
    changed = false;
    for (const key of keys) {
      const [now, plain] = [knobs[key], PLAIN[key]];
      if (now === plain) continue;
      const tries = [plain, ...(typeof now === 'number' && typeof plain === 'number' && Math.abs(now - plain) > 0.02 * Math.abs(from[key] as number) ? [(now + plain) / 2] : [])];
      const simpler = tries.map((value) => ({ ...knobs, [key]: value })).find(stillFails);
      if (!simpler) continue;
      knobs = simpler;
      changed = true;
    }
  }
  return { knobs, needed: keys.filter((key) => knobs[key] !== PLAIN[key]) };
}

export function replay(id: string, level: StrictnessName, simpler: boolean): Knobs {
  const one = caseOf(id);
  let knobs = guitarOf(id);
  if (simpler && failureOf(one, play(one, level, knobs))) {
    const { knobs: plainest, needed } = simplify(one, level, knobs);
    knobs = plainest;
    console.info(`Simplified: it still goes wrong on a plain guitar but for ${needed.join(', ') || 'nothing'}.`);
  }
  console.info('The guitar:', tidy(knobs));
  const own = TEMPLATES.find((t) => t.id === one.chord.id)?.voicing?.own ?? [];
  console.info(`Each string's own partials: ${own.map((s) => `${STRINGS[s.string]} ${s.partials.map((p) => p.h).join(',')}`).join('; ')}`);
  console.info('\nHow sure it is that each string rings, frame by frame (over 0 it does, under 0 it does not):');
  const outcome = play(one, level, knobs, (at, heard, ear) => {
    const sure = ear.weigh(own)?.map((v, i) => `${STRINGS[own[i].string]} ${v.toFixed(1).padStart(5)}`) ?? ['not heard for long enough yet'];
    const verdict = !heard.chordOk
      ? `sounds like ${heard.best.id}`
      : heard.ok
        ? 'right'
        : [
            heard.missing.length && `silent: ${names(heard.missing)}`,
            heard.unsure.length && `unsure: ${names(heard.unsure)}`,
            heard.extra.length && `extra: ${names(heard.extra)}`,
            heard.stray.length && `stray notes: ${heard.stray.join(' ')}`,
          ]
            .filter(Boolean)
            .join('; ');
    console.info(`${at.toFixed(2).padStart(5)} s  ${sure.join('  ')}  ${verdict}`);
  });
  console.info(`\n${outcome.accepted === null ? 'It never counted.' : `It counted ${outcome.accepted.toFixed(2)} s after the strum.`} ${failureOf(one, outcome) ?? 'The judge was right'}.`);
  return knobs;
}
