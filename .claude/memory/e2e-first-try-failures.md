---
name: e2e-first-try-failures
description: What a browser test failing its first try in a whole run, and passing alone, turned out to be on 2026-12-28: a key pressed before the app caught up with a click or a changed address, or the Mac's network changing under the browser (several blank pages at one instant)
metadata:
  type: project
---

Since a trace is recorded on a retry only (2026-12-27, see [[e2e-fake-clock]]), a test's steps come a few milliseconds apart, where recording a trace had put about 10 ms between them. On 2026-12-28 that showed two kinds of first-try failure in whole runs, each test passing when run alone.

**A key pressed before the app caught up.** Three tests, each fixed in the test:

- The app drops a clicked button's focus on a zero timeout after the pointer comes up (`onpointerup` in `src/app/App.svelte`), so that Space stays the run's. Under load that timeout can come after the test's next key. Then Escape on the Legend gave the button its focus and the timeout took it away; Space after `choose()` went to the dropdown, which opened again, and no run started; and ↓ on the view menu's button went nowhere.
- `page.goto('/#…')` within the same page comes back before the app has followed the new address: T pressed then opened the tuner from the old view, and closed back to it.
- The fix is to wait for what a player would see before the key: `not.toBeFocused()` on the button clicked (`choose()` in `e2e/fixtures.ts` does it for every dropdown), or the view's own mark (`#lessonCrumb`). The app wasn't changed: no player presses a key within a millisecond of letting a button go.

**The Mac's network changing.** Several tests fail at the same instant, on blank pages (`element(s) not found` for a whole view, or `getBoundingClientRect` of null straight after `goto`), in different workers, and pass when tried again. Chromium fails every request in flight with `net::ERR_NETWORK_CHANGED`, and a page being loaded then comes up with no app in it. Caught by logging `requestfailed` in the page fixture; it had looked like the dev server stalling. It came about once in six whole runs that day. What on the machine changes the network wasn't looked into. Nothing in the tests is wrong, and GitHub's machines shouldn't have it.

**How to apply:** when a test fails its first try in a whole run and passes alone, check for these two before suspecting the app: is a key pressed straight after a click or a `goto`, and did other tests fail at the same second. To see a network change, log `page.on('requestfailed')` for a run. After the three fixes, five whole runs in a row had nothing retried.
