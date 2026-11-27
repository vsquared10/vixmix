import { expect, test } from 'vitest';
import { pickNext } from './choice';

const items = ['a', 'b', 'c', 'd'];

// The 2017 loadMetaData() overwrote its index lookup with an unconditional
// random choice, so a track could repeat immediately. This is that fix.
test('pickNext never returns currentIndex when there is an alternative', () => {
  for (let current = 0; current < items.length; current += 1) {
    for (let r = 0; r < 20; r += 1) {
      const next = pickNext(items, current, () => r / 20);
      expect(next).not.toBe(current);
      expect(next).toBeGreaterThanOrEqual(0);
      expect(next).toBeLessThan(items.length);
    }
  }
});

test('pickNext can reach every other index', () => {
  const seen = new Set<number>();
  for (let r = 0; r < 100; r += 1) seen.add(pickNext(items, 1, () => r / 100));
  expect([...seen].sort()).toEqual([0, 2, 3]);
});

test('pickNext returns 0 for a single-item list', () => {
  expect(pickNext(['only'], 0)).toBe(0);
  expect(pickNext(['only'], null)).toBe(0);
});

test('pickNext returns -1 for an empty list', () => {
  expect(pickNext([], null)).toBe(-1);
  expect(pickNext([], 0)).toBe(-1);
});

test('pickNext with no current index can return any index including 0', () => {
  expect(pickNext(items, null, () => 0)).toBe(0);
  expect(pickNext(items, null, () => 0.99)).toBe(3);
});

test('pickNext tolerates an out-of-range current index', () => {
  expect(pickNext(items, 99, () => 0)).toBe(0);
});
