import { afterEach, expect, test, vi } from 'vitest';
import { ScreenWake } from './wake.ts';

/**
 * A browser with a screen wake lock. It grants each request at once, unless it is refusing, or
 * waiting until answerWaiting(); and it lets every lock go while the page is hidden.
 */
function fakeBrowser() {
  const page = { hidden: false };
  const locks: { released: boolean; release: () => Promise<void> }[] = [];
  const waiting: (() => void)[] = [];
  const grant = () => {
    const lock = {
      released: false,
      release: async () => {
        lock.released = true;
      },
    };
    locks.push(lock);
    return lock as WakeLockSentinel;
  };
  const browser = {
    asked: 0,
    refusing: false,
    waiting: false,
    /** The locks granted and not let go. */
    held: () => locks.filter((lock) => !lock.released).length,
    hide() {
      page.hidden = true;
      for (const lock of locks) lock.released = true;
    },
    show() {
      page.hidden = false;
    },
    answerWaiting() {
      for (const answer of waiting.splice(0)) answer();
    },
  };
  vi.stubGlobal('document', page);
  vi.stubGlobal('navigator', {
    wakeLock: {
      request() {
        browser.asked++;
        if (browser.refusing) return Promise.reject(new DOMException('Wake Lock permission request denied', 'NotAllowedError'));
        if (browser.waiting) return new Promise((resolve) => waiting.push(() => resolve(grant())));
        return Promise.resolve(grant());
      },
    },
  });
  return browser;
}

/** Lets the browser's answers come in. */
const answered = () => new Promise((resolve) => setTimeout(resolve));

afterEach(() => vi.unstubAllGlobals());

test('on, with the page visible, the screen is kept awake by one lock, however often it is synced', async () => {
  const browser = fakeBrowser();
  const wake = new ScreenWake();
  expect(wake.supported).toBe(true);
  wake.sync(true);
  wake.sync(true);
  await answered();
  wake.sync(true);
  await answered();
  expect(browser.held()).toBe(1);
  expect(browser.asked).toBe(1);
});

test('turned off, the lock is let go', async () => {
  const browser = fakeBrowser();
  const wake = new ScreenWake();
  wake.sync(true);
  await answered();
  wake.sync(false);
  wake.sync(false);
  await answered();
  expect(browser.held()).toBe(0);
  expect(browser.asked).toBe(1);
});

test('off, the lock is never asked for', async () => {
  const browser = fakeBrowser();
  new ScreenWake().sync(false);
  await answered();
  expect(browser.asked).toBe(0);
});

test('the browser lets the lock go while the page is hidden; visible again, it is asked for again', async () => {
  const browser = fakeBrowser();
  const wake = new ScreenWake();
  wake.sync(true);
  await answered();
  browser.hide();
  wake.sync(true);
  await answered();
  expect(browser.asked, 'not asked for while hidden').toBe(1);
  expect(browser.held()).toBe(0);
  browser.show();
  wake.sync(true);
  await answered();
  expect(browser.asked).toBe(2);
  expect(browser.held()).toBe(1);

  browser.hide();
  browser.show();
  wake.sync(true);
  await answered();
  expect(browser.asked, 'asked for again, even with no sync while hidden').toBe(3);
  expect(browser.held()).toBe(1);
});

test('a lock granted after it was turned off, or after the page was hidden, is let go', async () => {
  const browser = fakeBrowser();
  browser.waiting = true;
  const wake = new ScreenWake();
  wake.sync(true);
  wake.sync(false);
  browser.answerWaiting();
  await answered();
  expect(browser.held(), 'turned off').toBe(0);

  wake.sync(true);
  browser.hide();
  wake.sync(true);
  browser.answerWaiting();
  await answered();
  expect(browser.held(), 'hidden').toBe(0);
  expect(browser.asked).toBe(2);
});

test('turned off and back on before the browser answers, it is asked for once and kept', async () => {
  const browser = fakeBrowser();
  browser.waiting = true;
  const wake = new ScreenWake();
  wake.sync(true);
  wake.sync(false);
  wake.sync(true);
  browser.answerWaiting();
  await answered();
  expect(browser.asked).toBe(1);
  expect(browser.held()).toBe(1);
});

test('a refused lock is no error, and is asked for again at the next sync', async () => {
  const browser = fakeBrowser();
  browser.refusing = true;
  const wake = new ScreenWake();
  wake.sync(true);
  await answered();
  expect(browser.held()).toBe(0);
  expect(browser.asked, 'not asked over and over').toBe(1);
  browser.refusing = false;
  wake.sync(true);
  await answered();
  expect(browser.held()).toBe(1);
});

test('a browser with no wake lock is no error', async () => {
  vi.stubGlobal('document', { hidden: false });
  vi.stubGlobal('navigator', {});
  const wake = new ScreenWake();
  expect(wake.supported).toBe(false);
  wake.sync(true);
  await answered();
  wake.sync(false);
});
