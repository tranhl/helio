/**
 * localStorage keys. The app was called Open Chord Trainer, then Chord Dojo, before it became
 * Helio; data saved under the old names moves over the first time this module loads.
 */
export const PREFIX = 'helio:';
/** The old names, newest first: where both have the same key, the newer one's data is kept. */
export const LEGACY_PREFIXES = ['chord-dojo:', 'open-chord-trainer:'];

export const storageKey = (name: string) => `${PREFIX}${name}`;

/** What's kept under a key, parsed; null if nothing is, or it can't be read. */
export function readJson(key: string): unknown {
  try {
    return JSON.parse(localStorage.getItem(key) ?? 'null');
  } catch {
    return null;
  }
}

/** Keeps a value under a key, as JSON. */
export function writeJson(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Storage full or unavailable: this visit keeps it.
  }
}

/** Moves data saved under the old names to the new ones, unless there is newer data there already. */
export function migrateLegacyKeys() {
  try {
    for (const legacy of LEGACY_PREFIXES) {
      const keys = Array.from({ length: localStorage.length }, (_, i) => localStorage.key(i)).filter((key) => key?.startsWith(legacy));
      for (const key of keys) {
        if (key === null) continue;
        const old = localStorage.getItem(key);
        const name = key.slice(legacy.length);
        if (old !== null && localStorage.getItem(storageKey(name)) === null) localStorage.setItem(storageKey(name), old);
        localStorage.removeItem(key);
      }
    }
  } catch {
    // Storage unavailable (private mode, quota): nothing to move.
  }
}

migrateLegacyKeys();
