import type { Page } from '@playwright/test';

export const DELAY = 0.06; // seconds from the app playing a sound to the microphone hearing it
const ROOM = 0.001; // how loud the room is, of full scale: its hiss, under everything the microphone hears

/**
 * The microphone hears what the app plays, as it does through speakers: everything the app
 * sends to its output comes back into its microphone DELAY later, over the hiss of a quiet
 * room. So the echo canceller has the real thing to work on: the browser's own audio clock,
 * frames and latency. Call it before the page is opened.
 */
export async function loopBack(page: Page): Promise<void> {
  await page.addInitScript(
    ([delaySeconds, ROOM]) => {
      const contexts: AudioContext[] = [];
      window.AudioContext = class extends AudioContext {
        constructor(options?: AudioContextOptions) {
          super(options);
          contexts.push(this);
        }
      };
      let loop: DelayNode | null = null;
      const connect = AudioNode.prototype.connect as (this: AudioNode, ...args: unknown[]) => unknown;
      AudioNode.prototype.connect = function (this: AudioNode, ...args: unknown[]) {
        const result = connect.apply(this, args);
        if (loop && this.context === loop.context && args[0] === this.context.destination) connect.call(this, loop);
        return result;
      } as typeof AudioNode.prototype.connect;
      // The app makes its audio context before it asks for the microphone.
      navigator.mediaDevices.getUserMedia = async () => {
        const context = contexts[0];
        const delay = context.createDelay(1);
        delay.delayTime.value = delaySeconds;
        const microphone = context.createMediaStreamDestination();
        connect.call(delay, microphone);
        // A room is never silent, and the app counts the audio on by the audio itself: in exact silence it has only the clock.
        const hiss = context.createBuffer(1, 4 * context.sampleRate, context.sampleRate);
        let seed = 7;
        hiss.getChannelData(0).forEach((_, i, samples) => (samples[i] = ROOM * (((seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 31) - 1)));
        const room = context.createBufferSource();
        room.buffer = hiss;
        room.loop = true;
        connect.call(room, microphone);
        room.start();
        loop = delay;
        return microphone.stream;
      };
    },
    [DELAY, ROOM],
  );
}
