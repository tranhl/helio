import type { Frame } from '../listener.types.ts';

/** A microphone frame, and when it ends: seconds from the recording's start. */
export type RecordedFrame = Frame & { end: number };
