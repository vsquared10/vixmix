import '@testing-library/jest-dom/vitest';
import { configure } from '@testing-library/react';

/**
 * The default 1s async timeout is enough once modules are warm but not on a
 * cold Vite transform, which produced one intermittent failure. Raising it
 * removes the flake without weakening any assertion: a passing test still
 * passes on the first poll.
 */
configure({ asyncUtilTimeout: 5000 });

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

/**
 * jsdom implements no canvas contexts at all and logs "Not implemented" when
 * asked for one. Returning null is the honest answer — it is exactly what a
 * browser without WebGL returns — and it is the condition the visualizer's
 * fallback path is meant to handle, so the tests exercise the real branch
 * while the suite's output stays pristine.
 */
if (typeof HTMLCanvasElement !== 'undefined') {
  Object.defineProperty(HTMLCanvasElement.prototype, 'getContext', {
    configurable: true,
    writable: true,
    value: () => null,
  });
}
