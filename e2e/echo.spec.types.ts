import type { DiagnosticReport, EchoReport } from '../src/common/audio/diagnostics.types.ts';

declare global {
  interface Window {
    /** In dev: how the app's sounds were last heard by the microphone (see src/common/audio/diagnostics.ts). */
    helioEchoes: () => EchoReport;
    /** In dev: downloads a report and a capture of what the echo canceller was given, and returns the report. */
    helioDiagnose: () => Promise<DiagnosticReport>;
  }
}
