import { expect, test } from 'vitest';
import { reshuffleAvoiding, shuffleOrder } from './choice';

/**
 * Replaces the tests for `pickNext`, which drew a fresh random track on every
 * advance. That is "random next", not shuffle: it only guaranteed the NEXT
 * track differed, so a four-track mood could play 1,3,1,3,2 and leave a track
 * unheard for a long time. Victor's 2017 intent was a shuffle, so the engine
 * now plays a shuffled permutation to its end and reshuffles.
 *
 * `rng` is injectable so the permutation is deterministic under test; nothing
 * in production passes it.
 */

/** An rng that walks a fixed list of values, so a shuffle is reproducible. */
function scriptedRng(values: number[]): () => number {
  let i = 0;
  return () => values[i++ % values.length] ?? 0;
}

const sorted = (xs: number[]) => [...xs].sort((a, b) => a - b);

// ---- shuffleOrder ----

test('shuffleOrder returns every index exactly once', () => {
  // The property that makes it a shuffle rather than a sampler. Checked over
  // many draws because a single lucky permutation proves nothing.
  for (let run = 0; run < 200; run += 1) {
    const order = shuffleOrder(7);
    expect(sorted(order)).toEqual([0, 1, 2, 3, 4, 5, 6]);
  }
});

test('shuffleOrder handles the degenerate lengths', () => {
  expect(shuffleOrder(0)).toEqual([]);
  expect(shuffleOrder(1)).toEqual([0]);
});

test('shuffleOrder is deterministic for a given rng', () => {
  const a = shuffleOrder(5, scriptedRng([0.9, 0.1, 0.5, 0.3]));
  const b = shuffleOrder(5, scriptedRng([0.9, 0.1, 0.5, 0.3]));
  expect(a).toEqual(b);
  expect(sorted(a)).toEqual([0, 1, 2, 3, 4]);
});

test('shuffleOrder actually permutes rather than returning input order', () => {
  // A loop that never swapped would still return "a permutation", so pin the
  // rng to force every swap and check the result moved.
  //
  // It has to be pinned LOW. At rng -> 1 the draw is
  // `min(i, floor(0.999 * (i + 1)))`, which is i itself, so every element
  // swaps with itself and the identity comes back out — correct Fisher-Yates,
  // and a useless test. At rng -> 0 every element swaps with index 0.
  const order = shuffleOrder(6, () => 0);
  expect(order).toEqual([1, 2, 3, 4, 5, 0]);
  expect(sorted(order)).toEqual([0, 1, 2, 3, 4, 5]);
});

// ---- reshuffleAvoiding ----

test('reshuffleAvoiding never opens on the track that just played', () => {
  // The seam between two passes is the only place a shuffle can repeat a
  // track back to back. Every rng, every run.
  for (let run = 0; run < 300; run += 1) {
    for (const justPlayed of [0, 1, 2, 3]) {
      expect(reshuffleAvoiding(4, justPlayed)[0]).not.toBe(justPlayed);
    }
  }
});

test('reshuffleAvoiding still returns a full permutation', () => {
  // Avoiding a repeat must not drop the avoided track from the pass — it
  // simply plays later, so every track is still heard once per pass.
  for (let run = 0; run < 200; run += 1) {
    expect(sorted(reshuffleAvoiding(5, 2))).toEqual([0, 1, 2, 3, 4]);
  }
});

test('reshuffleAvoiding repeats when a one-track list leaves no choice', () => {
  // Nothing else can play. Restarting the only track is the honest outcome.
  expect(reshuffleAvoiding(1, 0)).toEqual([0]);
});

test('reshuffleAvoiding with nothing to avoid is a plain shuffle', () => {
  expect(sorted(reshuffleAvoiding(4, null))).toEqual([0, 1, 2, 3]);
  expect(reshuffleAvoiding(0, null)).toEqual([]);
});

test('reshuffleAvoiding tolerates an out-of-range index to avoid', () => {
  expect(sorted(reshuffleAvoiding(3, 99))).toEqual([0, 1, 2]);
});
