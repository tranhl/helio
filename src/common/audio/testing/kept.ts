import type { Entry } from './kept.types.ts';

/** Sounds made already, each under what made it, in a set amount of memory: past it, the ones asked for longest ago are let go. */
export class Kept<Sound> {
  private readonly entries = new Map<string, Entry<Sound>>();
  private readonly room: number;
  private readonly sizeOf: (sound: Sound) => number;
  private bytes = 0;

  /** `room` is the most bytes kept, and `sizeOf` says how many a sound takes. */
  constructor(room: number, sizeOf: (sound: Sound) => number) {
    this.room = room;
    this.sizeOf = sizeOf;
  }

  get(key: string): Sound | undefined {
    const entry = this.entries.get(key);
    if (!entry) return undefined;
    // Asked for again, it goes to the back of the line.
    this.entries.delete(key);
    this.entries.set(key, entry);
    return entry.sound;
  }

  /** Keeps a sound; one kept already is measured again, as it may have grown. */
  put(key: string, sound: Sound): void {
    this.bytes -= this.entries.get(key)?.bytes ?? 0;
    this.entries.delete(key);
    const bytes = this.sizeOf(sound);
    this.entries.set(key, { sound, bytes });
    this.bytes += bytes;
    for (const [oldest, entry] of this.entries) {
      if (this.bytes <= this.room || oldest === key) break;
      this.entries.delete(oldest);
      this.bytes -= entry.bytes;
    }
  }
}
