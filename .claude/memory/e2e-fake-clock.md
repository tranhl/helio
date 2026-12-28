---
name: e2e-fake-clock
description: A fake clock and audio for the browser tests was built on 2026-12-27 (a run from 70 s to 31) and turned down by the user the next day, for the risk of it drifting from the browser's real audio; don't rebuild or offer it; what it showed about where the tests' time goes
metadata:
  type: project
---

On 2026-12-27, after the overnight speed-up ([[dev-loop-speed]]), the user asked: "Look into why the browser tests take up so much time. See if we can apply alternative approaches." I built a clock and audio made in the page: `performance.now`, `Date`, the timers and `AudioContext` replaced by fakes on one clock, run 8 times fast through a test's waits. A whole run went from 69 to 73 s to about 31 s, 139 of 139 passing.

On 2026-12-28 the user asked for its risks, said "Not now" to a nightly GitHub run on the browser's own audio, and then turned it down: "Let's not proceed with the fakes for now. I don't think it's worth the risk of having drift." It was taken out the same day. None of it was ever committed, and no copy is kept in the repo.

**Why:** on the fakes, 133 of the 139 tests passed against my copy of Web Audio and not Chromium's: always 48 kHz, 16 ms of output latency, no delay between contexts, my own filter arithmetic. Latency, the canceller and calibration, where that month's bugs had been, depend most on what the real one does. And nothing in CI ran the tests on the real audio, so they could come to need the fake's exactness with nobody noticing.

**How to apply:** the browser tests stay on the browser's own audio, in real time. Don't rebuild the fakes, and don't offer them or the nightly run again unless the user brings it up ("for now" was their word).

**What the work showed, which still holds:**

- Where a run's time goes (14 workers, 773 s of tests): two thirds is waiting, in real time, for something played to be heard (64 expectations of a second or more, 93 fixed sleeps, four tests that watch every frame of a run); 12% is page loads from the dev server, 346 requests each.
- Recording a trace of every test took half a run's processor time (476 s against 243). That one was kept: `trace: 'on-first-retry'`. It was my call; the user was told twice and didn't object. It is one line to turn back in `playwright.config.ts`.
- Chromium's own virtual time (`Emulation.setVirtualTimePolicy`) moves `performance.now()` and `Date` and leaves an `AudioContext` standing: 20 s of it moved the audio clock 0.00 s. There is no faster-than-real-time run without making the audio too.
- Three tests had leaned on Playwright being slow. Their fixes were kept, as plain waits: the box 1 scale test ([[scale-box-1-flake]]), the Challenge time-out test (it waited 2.8 s for two time-outs, the second due at 3.3 s; now 3.7), and the phone test that reloaded before a fold was saved. More of the kind, found once the fakes were out: [[e2e-first-try-failures]].
- If it is ever asked for again: the clock must never pass a timer that's due and must run one timer to a turn of the page; the audio is worked out from the clock when an analyser asks; fast only through waits (run fast throughout, 13 tests failed: countdowns a test must act inside, and tests that watch frames); 16 times fast was no quicker than 8.
