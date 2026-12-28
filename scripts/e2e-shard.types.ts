/** A test as Playwright lists it: where it is, and the name its time is kept under. */
export interface ListedTest {
  /** `e2e/file.spec.ts:line`, as `playwright test` takes it. */
  at: string;
  /** The file and the test's title, with any groups it is in: it stays the same when lines move. */
  name: string;
  /** Seconds its last passing try took, in a report of a run; none in a list. */
  seconds: number | null;
}

/** The parts of Playwright's JSON report this reads (`--reporter=json`, with or without `--list`). */
export interface ReportSuite {
  title: string;
  suites?: ReportSuite[];
  specs?: { title: string; file: string; line: number; tests: { results: { status: string; duration: number }[] }[] }[];
}

export interface Report {
  suites: ReportSuite[];
}
