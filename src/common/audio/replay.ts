/**
 * Gives a fresh echo canceller what helioDiagnose()'s capture says the app's was given (see
 * capture.ts), in the same order: each sound played and called off, each reset, and each frame,
 * cut from the audio as the microphone heard it. Where the capture holds every frame since the
 * canceller began, it hears what the app's did, hearing for hearing; where it doesn't, it starts
 * afresh at the capture's start, as the app's does after a reset. So a change to the canceller
 * can be tried on the audio from the machine it failed on.
 */
import { EchoCanceller } from './echo.ts';
import { EchoCapture, fromBase64 } from './capture.ts';
import type { DiagnosticReport } from './diagnostics.types.ts';
import type { Replay } from './replay.types.ts';

/** Replays a report's capture: `channels` are its WAV's (the first, the microphone as heard, is all it needs). */
export function replay({ capture }: Pick<DiagnosticReport, 'capture'>, channels: Float32Array[]): Replay {
  const { sampleRate, start, sounds, inputs } = capture;
  const heard = channels[0];
  const dry = sounds.map((sound) => fromBase64(sound.samples));
  const canceller = new EchoCanceller(sampleRate);
  const watch = new EchoCapture(sampleRate, { seconds: capture.length / sampleRate, entries: Infinity, name: (d) => sounds[dry.indexOf(d)].name });
  canceller.watch = watch;
  const callOffs = new Map<string, (now: number) => void>();
  for (const input of inputs) {
    switch (input.kind) {
      case 'played':
        callOffs.set(`${input.sound} ${input.at}`, canceller.played(dry[input.sound], input.at, input.level));
        break;
      case 'calledOff':
        callOffs.get(`${input.sound} ${input.at}`)?.(input.now);
        break;
      case 'reset':
        canceller.reset();
        break;
      case 'frame':
        canceller.latency = input.latency;
        canceller.clean(input.samples ? fromBase64(input.samples) : heard.slice(input.end - input.length - start, input.end - start), input.end);
        break;
    }
  }
  const log = watch.log;
  return { hearings: log.flatMap((entry) => (entry.kind === 'heard' ? [entry.hearing] : [])), log, stats: { ...canceller.stats } };
}
