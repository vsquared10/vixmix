import '@testing-library/jest-dom/vitest';

/**
 * jsdom ships no media playback, so HTMLMediaElement.play/pause/load log
 * "Not implemented" to the console. Production code calling them is correct;
 * the gap is the environment's. Shimming them here keeps test output pristine
 * instead of training us to ignore warnings.
 */
// Guarded: the live integration tests run with `@vitest-environment node`,
// where no DOM exists at all.
if (typeof HTMLMediaElement !== 'undefined') {
  for (const method of ['play', 'pause', 'load'] as const) {
    Object.defineProperty(HTMLMediaElement.prototype, method, {
      configurable: true,
      writable: true,
      value: method === 'play' ? () => Promise.resolve() : () => undefined,
    });
  }
}
