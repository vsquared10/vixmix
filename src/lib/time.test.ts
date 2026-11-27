import { expect, test } from 'vitest';
import { formatClock, formatRemaining } from './time';

// Review Focus 5: `duration` is NaN until metadata loads. The 2017 build
// handled this with a literal "-0:00"; the requirement is that no "NaN:NaN"
// ever reaches the DOM.
test('formatClock(NaN) is "0:00"', () => {
  expect(formatClock(Number.NaN)).toBe('0:00');
});

test('formatRemaining(NaN) is "-0:00"', () => {
  expect(formatRemaining(Number.NaN)).toBe('-0:00');
});

test('formatClock zero-pads the seconds', () => {
  expect(formatClock(7)).toBe('0:07');
});

test('formatClock rolls over into minutes', () => {
  expect(formatClock(102)).toBe('1:42');
});

test('formatClock(0) is "0:00"', () => {
  expect(formatClock(0)).toBe('0:00');
});

test('formatClock handles durations past an hour without losing minutes', () => {
  expect(formatClock(3700)).toBe('61:40');
});

test('negative and infinite inputs degrade to zero rather than garbage', () => {
  expect(formatClock(-5)).toBe('0:00');
  expect(formatClock(Number.POSITIVE_INFINITY)).toBe('0:00');
  expect(formatRemaining(-5)).toBe('-0:00');
  expect(formatRemaining(Number.POSITIVE_INFINITY)).toBe('-0:00');
});

test('formatRemaining renders a real remaining time', () => {
  expect(formatRemaining(67)).toBe('-1:07');
});
