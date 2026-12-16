/** Shares work out between the machine's cores, a worker on each. */
import { availableParallelism } from 'node:os';
import { Worker } from 'node:worker_threads';
import type { Share } from './fuzz.types.ts';

/** Starts the worker module on every core but one, and gathers what each posts, as it comes. */
export async function acrossCores<Work, Result>(module: URL, work: Work, onResult: (result: Result) => void): Promise<void> {
  const of = Math.max(1, availableParallelism() - 1);
  await Promise.all(
    Array.from({ length: of }, (_, index) => {
      const share: Share<Work> = { work, index, of };
      const worker = new Worker(module, { workerData: share });
      worker.on('message', onResult);
      return new Promise<void>((resolve, reject) => {
        worker.on('error', reject);
        worker.on('exit', (code) => (code ? reject(new Error(`A worker stopped with code ${code}.`)) : resolve()));
      });
    }),
  );
}
