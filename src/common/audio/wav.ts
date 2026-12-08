/**
 * WAV files of 32-bit float samples, so audio far quieter than a 16-bit file can hold (what's
 * left of an echo taken out) comes through as it was. Written for helioDiagnose()'s capture,
 * read back to replay it (see diagnostics.ts, replay.ts).
 */
import type { Wav } from './wav.types.ts';

const FLOAT = 3; // the format code of IEEE floats
const EXTENSIBLE = 0xfffe; // a format code that says the real one is further on

/** A WAV file of the channels, interleaved. */
export function writeWav({ sampleRate, channels }: Wav): ArrayBuffer {
  const frames = channels[0]?.length ?? 0;
  const block = 4 * channels.length;
  const header = 12 + 26 + 12 + 8;
  const view = new DataView(new ArrayBuffer(header + frames * block));
  let at = 0;
  const text = (s: string) => [...s].forEach((c) => view.setUint8(at++, c.charCodeAt(0)));
  const u16 = (v: number) => {
    view.setUint16(at, v, true);
    at += 2;
  };
  const u32 = (v: number) => {
    view.setUint32(at, v, true);
    at += 4;
  };
  text('RIFF');
  u32(view.byteLength - 8);
  text('WAVE');
  text('fmt ');
  u32(18);
  u16(FLOAT);
  u16(channels.length);
  u32(sampleRate);
  u32(sampleRate * block);
  u16(block);
  u16(32);
  u16(0); // no extension
  text('fact'); // how many samples each channel holds: a file not of whole numbers must say
  u32(4);
  u32(frames);
  text('data');
  u32(frames * block);
  for (let i = 0; i < frames; i++) {
    for (const channel of channels) {
      view.setFloat32(at, channel[i], true);
      at += 4;
    }
  }
  return view.buffer;
}

/** The channels of a WAV file of 32-bit floats, as writeWav writes. Throws on any other. */
export function readWav(file: ArrayBuffer | Uint8Array): Wav {
  const bytes = file instanceof Uint8Array ? file : new Uint8Array(file);
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const text = (at: number) => String.fromCharCode(...bytes.subarray(at, at + 4));
  if (text(0) !== 'RIFF' || text(8) !== 'WAVE') throw new Error('Not a WAV file.');
  let format: { channels: number; sampleRate: number } | null = null;
  for (let at = 12; at + 8 <= bytes.length; ) {
    const id = text(at);
    const size = view.getUint32(at + 4, true);
    const body = at + 8;
    if (id === 'fmt ') {
      const code = view.getUint16(body, true);
      const float = code === FLOAT || (code === EXTENSIBLE && size >= 26 && view.getUint16(body + 24, true) === FLOAT);
      if (!float || view.getUint16(body + 14, true) !== 32) throw new Error('Not a WAV file of 32-bit floats.');
      format = { channels: view.getUint16(body + 2, true), sampleRate: view.getUint32(body + 4, true) };
    } else if (id === 'data') {
      if (!format) throw new Error('A WAV file with its samples before their format.');
      const frames = Math.floor(Math.min(size, bytes.length - body) / (4 * format.channels));
      const channels = Array.from({ length: format.channels }, () => new Float32Array(frames));
      let p = body;
      for (let i = 0; i < frames; i++) {
        for (const channel of channels) {
          channel[i] = view.getFloat32(p, true);
          p += 4;
        }
      }
      return { sampleRate: format.sampleRate, channels };
    }
    at = body + size + (size % 2); // chunks start on an even byte
  }
  throw new Error('A WAV file with no samples.');
}
