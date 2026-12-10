/** The types of what format.ts writes. */

/** How a run was set up: its mode, and in a challenge the time each chord was allowed, a figure apart from it ("Challenge", "3.0 s"). */
export interface RunSetup {
  mode: string;
  limit: string | null;
}
