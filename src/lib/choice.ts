/**
 * Shuffled playback order.
 *
 * This replaces `pickNext`, which drew a fresh random track on every advance.
 * That only guaranteed the NEXT track differed from the current one, so a
 * four-track mood could play 1,3,1,3,2 and leave a track unheard for a long
 * stretch. Victor's 2017 intent was a shuffle: play a permutation to its end,
 * then reshuffle and go again.
 *
 * `rng` is injectable so the order is deterministic under test; nothing in
 * production passes it.
 */

/** A Fisher-Yates permutation of 0..length-1. */
export function shuffleOrder(length: number, rng: () => number = Math.random): number[] {
  if (length <= 0) return [];

  const order = Array.from({ length }, (_, index) => index);
  // Walk from the end, swapping each element with one at or before it. Going
  // downward is what keeps every permutation equally likely; the common
  // upward variant with a full-range draw is measurably biased.
  for (let i = length - 1; i > 0; i -= 1) {
    const j = Math.min(i, Math.floor(rng() * (i + 1)));
    const a = order[i] as number;
    const b = order[j] as number;
    order[i] = b;
    order[j] = a;
  }
  return order;
}

/**
 * A fresh shuffled pass that does not open on `avoid`.
 *
 * The seam between two passes is the one place a shuffle can repeat a track
 * back to back, and that is the only repeat a listener actually notices.
 *
 * It SWAPS the collision to second place rather than dropping it. Skipping it
 * instead would mean that track never plays in the new pass, quietly breaking
 * the guarantee that every track is heard once per pass — and the listener
 * cannot tell the difference, because either way the track they just heard is
 * not the one that plays next.
 */
export function reshuffleAvoiding(
  length: number,
  avoid: number | null,
  rng: () => number = Math.random,
): number[] {
  const order = shuffleOrder(length, rng);
  if (order.length < 2 || avoid === null) return order;
  if (order[0] !== avoid) return order;

  const first = order[0] as number;
  const second = order[1] as number;
  order[0] = second;
  order[1] = first;
  return order;
}
