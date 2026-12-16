/** One core's share of a fuzz: plays its strums and posts each outcome. */
import { parentPort, workerData } from 'node:worker_threads';
import { caseOf, idsOf } from './cases.ts';
import { play } from './play.ts';
import type { Plan, Share } from './fuzz.types.ts';

const { work, index, of } = workerData as Share<Plan>;
idsOf(work).forEach((id, i) => {
  if (i % of === index) parentPort?.postMessage(play(caseOf(id), work.level));
});
