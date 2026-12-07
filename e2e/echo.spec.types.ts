import type { EchoReport } from '../src/common/audio/diagnostics.types.ts';

declare global {
  interface Window {
    /** In dev: how the app's sounds were last heard by the microphone (see src/common/audio/diagnostics.ts). */
    helioEchoes: () => EchoReport;
  }
}
