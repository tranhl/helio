import type { LogEntry } from './capture.types.ts';
import type { EchoStats, Hearing } from './echo.types.ts';

/** What a fresh canceller made of a capture (see replay.ts). */
export interface Replay {
  hearings: Hearing[];
  log: LogEntry[];
  stats: EchoStats;
}
