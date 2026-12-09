/** The screen wake lock, as the app has it: held (the browser's sentinel), asked for and not yet answered, or none. */
export type Lock = WakeLockSentinel | 'asking' | null;
