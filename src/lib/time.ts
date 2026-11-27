/**
 * Clock formatting that cannot produce garbage.
 *
 * Review Focus 5: an `<audio>` element reports `duration` as NaN until
 * metadata loads, and `currentTime` can briefly be NaN or Infinity. The 2017
 * build papered over this with a literal "-0:00". Here the guard is the
 * function's contract, so no caller can leak "NaN:NaN" into the DOM.
 */
function sanitize(seconds: number): number {
  if (!Number.isFinite(seconds) || seconds < 0) return 0;
  return Math.floor(seconds);
}

function mmss(seconds: number): string {
  const total = sanitize(seconds);
  const minutes = Math.floor(total / 60);
  const secs = total % 60;
  return `${minutes}:${String(secs).padStart(2, '0')}`;
}

/** Elapsed time, e.g. "0:07", "1:42". Minutes are not capped at 59. */
export function formatClock(seconds: number): string {
  return mmss(seconds);
}

/** Time left, e.g. "-0:07". Always carries the leading minus, as in 2017. */
export function formatRemaining(remaining: number): string {
  return `-${mmss(remaining)}`;
}
