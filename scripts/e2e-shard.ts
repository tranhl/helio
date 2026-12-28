/**
 * Which browser tests one of CI's machines runs.
 *
 *   node scripts/e2e-shard.ts 3 12               the tests of part 3 of 12, for `playwright test`
 *   node scripts/e2e-shard.ts --update run.json  keeps each test's time from a report of a whole run
 *
 * The browser tests are real-time, so a part takes as long as its tests' own seconds, and
 * Playwright's `--shard` cuts the list into parts with as many tests each, in the files' order:
 * of six parts the first took 247 s and the quickest 75, and the whole run waited for the first.
 * Here every test goes to the part with the least in it so far, the longest tests first, by the
 * seconds each took when last measured (e2e/durations.json). Twelve parts are then within a
 * second or two of each other.
 *
 * A test is always in exactly one part, whatever the times say: they only decide which. A test
 * with no time kept (a new one, or one renamed) counts as a middling one, so the file needs
 * bringing up to date only when the parts have drifted apart:
 *
 *   PLAYWRIGHT_JSON_OUTPUT_NAME=run.json npx playwright test --reporter=json
 *   node scripts/e2e-shard.ts --update run.json
 */
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import type { ListedTest, Report, ReportSuite } from './e2e-shard.types.ts';

const KEPT = fileURLToPath(new URL('../e2e/durations.json', import.meta.url));
const ROOT = fileURLToPath(new URL('..', import.meta.url));

/** Every test in a report, in the files' order. */
function testsOf(report: Report): ListedTest[] {
  const tests: ListedTest[] = [];
  const walk = (suite: ReportSuite, groups: string[]) => {
    for (const spec of suite.specs ?? []) {
      const passed = spec.tests.flatMap((test) => test.results).filter((result) => result.status === 'passed');
      tests.push({ at: `e2e/${spec.file}:${spec.line}`, name: [spec.file, ...groups, spec.title].join(' > '), seconds: passed.length ? passed[passed.length - 1].duration / 1000 : null });
    }
    for (const inner of suite.suites ?? []) walk(inner, [...groups, inner.title]);
  };
  for (const file of report.suites) walk(file, []);
  return tests.sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
}

/**
 * The tests cut into `count` parts of about as many seconds each: the longest first, each to
 * the part with the least so far. A part names its tests by line, and tests written in a loop
 * share one, so those go together.
 * @returns each part's lines, as `playwright test` takes them
 */
export function parts(tests: ListedTest[], kept: Record<string, number>, count: number): string[][] {
  const known = Object.values(kept).sort((a, b) => a - b);
  const middling = known.length ? known[known.length >> 1] : 1;
  const lines = new Map<string, number>(); // seconds, by line
  for (const test of tests) lines.set(test.at, (lines.get(test.at) ?? 0) + (kept[test.name] ?? middling));
  const out = Array.from({ length: count }, () => ({ total: 0, lines: [] as string[] }));
  // Ties go by line, and to the first part, so every machine cuts the list the same way.
  for (const [at, seconds] of [...lines].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1))) {
    const least = out.reduce((least, part) => (part.total < least.total ? part : least));
    least.lines.push(at);
    least.total += seconds;
  }
  return out.map((part) => part.lines);
}

const [first, second] = process.argv.slice(2);
if (first === '--update') {
  const tests = testsOf(JSON.parse(readFileSync(second, 'utf8')));
  const timed = tests.filter((test) => test.seconds !== null);
  if (timed.length < tests.length) throw new Error(`${tests.length - timed.length} of ${tests.length} tests didn't pass in ${second}: a report of a whole passing run is needed`);
  writeFileSync(KEPT, `${JSON.stringify(Object.fromEntries(timed.map((test) => [test.name, Math.round(test.seconds! * 10) / 10])), null, 2)}\n`);
  console.log(`${timed.length} tests' times kept, ${Math.round(timed.reduce((sum, test) => sum + test.seconds!, 0))} s in all`);
} else {
  const [part, count] = [Number(first), Number(second)];
  if (!(Number.isInteger(part) && Number.isInteger(count) && part >= 1 && part <= count)) throw new Error('usage: node scripts/e2e-shard.ts <part> <parts>, or --update <report.json>');
  const list = execFileSync('npx', ['playwright', 'test', '--list', '--reporter=json'], { cwd: ROOT, encoding: 'utf8', maxBuffer: 2 ** 28 });
  const mine = parts(testsOf(JSON.parse(list)), JSON.parse(readFileSync(KEPT, 'utf8')), count)[part - 1];
  if (!mine.length) throw new Error(`part ${part} of ${count} has no tests: there are fewer tests than parts`);
  console.log(mine.join(' '));
}
