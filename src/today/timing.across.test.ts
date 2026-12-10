import { expect, test } from 'vitest';
import { planRun } from './timing.ts';
import { spiderWalk } from './exercises.ts';
import { time } from './testing/run.ts';
import { ACROSS, across, ACROSS_SCENARIOS, testAcross } from './testing/across.ts';

// Note timing across strings, each note ringing on, in a file of its own so it runs beside
// timing.test.ts and timing.held.test.ts (see testing/across.ts).

testAcross('each note ringing on');

/**
 * A note's pitch is what rose as it began (see risenNote), and a note ringing on only fades: so no
 * note ringing, its own octave below included, makes a wrong note heard as the one planned.
 */
test('a wrong note picked over right ones ringing on is heard wrong: every other pair of a walk across strings a fret out, the fingers kept down', { timeout: 300_000 }, () => {
  for (const pattern of ACROSS) {
    for (const shift of [1, -1]) {
      for (const [bpm, perBeat] of [[80, 2], [120, 4]] as const) {
        const plan = planRun(spiderWalk(1, pattern), { bpm, perBeat });
        // Two wrong, two right: each wrong note is picked over right ones ringing (on a diagonal, its octave below).
        const offBy = plan.notes.map((_, i) => (Math.floor(i / 2) % 2 ? shift : 0));
        const { results } = time(plan, { ...ACROSS_SCENARIOS['fingers kept down'], offBy });
        const passed = results.flatMap(({ note, heard }, i) => (offBy[i] && heard?.midi === note.midi ? [i] : []));
        expect(passed, `${across(pattern)}, a fret ${shift > 0 ? 'up' : 'down'}, ${bpm} bpm ×${perBeat}: notes played a fret out, heard as planned`).toEqual([]);
      }
    }
  }
});
