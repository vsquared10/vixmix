import { renderHook } from '@testing-library/react';
import { act } from 'react';
import { afterEach, expect, test } from 'vitest';
import { WHEEL_GUTTER, WHEEL_SIZE, useWheelScale } from './useWheelScale';

function setViewport(width: number, height = 900) {
  Object.defineProperty(window, 'innerWidth', { configurable: true, value: width });
  Object.defineProperty(window, 'innerHeight', { configurable: true, value: height });
}

const scale = () => Number(document.documentElement.style.getPropertyValue('--wheel-scale'));

afterEach(() => {
  document.documentElement.style.removeProperty('--wheel-scale');
});

test('the scale is a unitless number, not a CSS length', () => {
  // The whole reason this hook exists: `calc((100vw - 32px) / 400)` is a
  // LENGTH, and CSS cannot divide a length by a length to get a ratio. Feeding
  // that to scale() is invalid, so the transform is dropped and the wheel
  // overflows at full size. Only JS can produce the number.
  setViewport(375);
  renderHook(() => useWheelScale());

  const raw = document.documentElement.style.getPropertyValue('--wheel-scale');
  expect(raw).not.toContain('calc');
  expect(raw).not.toContain('px');
  expect(Number.isFinite(Number(raw))).toBe(true);
});

test('a wide viewport leaves the wheel at its native size', () => {
  setViewport(1440);
  renderHook(() => useWheelScale());
  expect(scale()).toBe(1);
});

test('a phone viewport shrinks the wheel to fit inside the gutter', () => {
  setViewport(375);
  renderHook(() => useWheelScale());

  expect(scale()).toBeCloseTo((375 - WHEEL_GUTTER) / WHEEL_SIZE, 5);
  expect(scale() * WHEEL_SIZE).toBeLessThanOrEqual(375 - WHEEL_GUTTER);
});

test('the scaled wheel never exceeds the viewport at 320px', () => {
  setViewport(320);
  renderHook(() => useWheelScale());
  expect(scale() * WHEEL_SIZE).toBeLessThanOrEqual(320);
});

test('a short viewport constrains the wheel too, not just a narrow one', () => {
  // Landscape on a phone is wide and short; scaling on width alone would run
  // the wheel off the top and bottom.
  setViewport(900, 400);
  renderHook(() => useWheelScale());
  expect(scale()).toBeLessThan(1);
});

test('the scale follows a resize', () => {
  setViewport(1440);
  renderHook(() => useWheelScale());
  expect(scale()).toBe(1);

  act(() => {
    setViewport(375);
    window.dispatchEvent(new Event('resize'));
  });

  expect(scale()).toBeLessThan(1);
});

test('the listener is removed on unmount', () => {
  setViewport(1440);
  const { unmount } = renderHook(() => useWheelScale());
  unmount();

  setViewport(375);
  window.dispatchEvent(new Event('resize'));

  expect(scale()).toBe(1);
});

test('the scale never collapses to zero or negative on a tiny viewport', () => {
  setViewport(40, 40);
  renderHook(() => useWheelScale());
  expect(scale()).toBeGreaterThan(0);
});
