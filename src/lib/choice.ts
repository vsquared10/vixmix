/**
 * Random selection that never immediately repeats.
 *
 * The 2017 `loadMetaData()` looked up a track by index and then overwrote that
 * lookup with an unconditional random choice, so the same track could play
 * twice in a row and the explicit index was silently ignored.
 *
 * `rng` is injectable so selection is deterministic under test; nothing in
 * production passes it.
 */
export function pickNext<T>(
  items: T[],
  currentIndex: number | null,
  rng: () => number = Math.random,
): number {
  if (items.length === 0) return -1;
  if (items.length === 1) return 0;

  const inRange = currentIndex !== null && currentIndex >= 0 && currentIndex < items.length;
  if (!inRange) {
    return Math.min(items.length - 1, Math.floor(rng() * items.length));
  }

  // Draw from the list with the current item removed, then map back. This
  // picks uniformly among the alternatives in one draw — no rejection loop,
  // so a bad rng cannot make it spin.
  const drawn = Math.min(items.length - 2, Math.floor(rng() * (items.length - 1)));
  return drawn >= currentIndex ? drawn + 1 : drawn;
}
