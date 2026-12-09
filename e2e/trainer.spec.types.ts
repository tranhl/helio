/** The trainer tests' types (see trainer.spec.ts). */

declare global {
  interface Window {
    /** The fake screen wake lock's tally: the locks asked for, and those not let go. */
    wakeLocks: { asked: number; held: number };
  }
}

export {};
