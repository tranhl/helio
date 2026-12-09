/**
 * Keeps the screen awake: the one place that asks the browser for a screen wake lock, and lets
 * it go. A lock is held while Keep awake is on in Settings and the page is visible (App.svelte
 * syncs it as either changes). The browser lets the lock go whenever the page is hidden, so it
 * is asked for again once the page is back. It may also refuse a lock, or let one go, at any
 * time (a battery saver, say): App.svelte syncs it again whenever the page is clicked or a key
 * is pressed.
 */
import type { Lock } from './wake.types.ts';

export class ScreenWake {
  #on = false; // Keep awake, as of the last sync
  #lock: Lock = null;

  /** This browser can keep the screen awake. */
  get supported(): boolean {
    return 'wakeLock' in navigator;
  }

  /**
   * Holds the lock while `on` and the page is visible, and lets it go otherwise. Any number of
   * calls come to the same: each asks for, or lets go of, only what differs.
   */
  sync(on: boolean): void {
    this.#on = on;
    this.#settle();
  }

  #settle() {
    const lock = this.#lock;
    if (lock === 'asking') return; // settled again once the browser answers
    const wanted = this.#on && !document.hidden;
    const held = lock !== null && !lock.released; // the browser lets it go while the page is hidden
    if (wanted && !held) void this.#ask();
    else if (!wanted && lock !== null) {
      this.#lock = null;
      lock.release().catch(() => {});
    }
  }

  async #ask() {
    if (!this.supported) return;
    this.#lock = 'asking';
    try {
      this.#lock = await navigator.wakeLock.request('screen');
    } catch {
      this.#lock = null; // refused (a battery saver, say): the screen sleeps as usual
      return;
    }
    this.#settle(); // turned off, or the page hidden, while the browser answered
  }
}

export const screenWake = new ScreenWake();
