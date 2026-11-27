import { render, screen } from '@testing-library/react';
import { expect, test } from 'vitest';
import { ProgressArc } from './ProgressArc';

const arc = () => screen.getByTestId('progress-pie');

test('rotation is 0deg at progress 0', () => {
  render(<ProgressArc progress={0} duration={200} />);
  expect(arc()).toHaveStyle({ transform: 'rotate(0deg)' });
});

test('rotation is 180deg at completion', () => {
  // The 2017 arc swept ratio * 180 degrees across a half-clipped circle.
  render(<ProgressArc progress={200} duration={200} />);
  expect(arc()).toHaveStyle({ transform: 'rotate(180deg)' });
});

test('rotation is 90deg at the halfway point', () => {
  render(<ProgressArc progress={100} duration={200} />);
  expect(arc()).toHaveStyle({ transform: 'rotate(90deg)' });
});

test('shows 0:00 and -0:00 while duration is NaN', () => {
  // Review Focus 5: duration is NaN until metadata loads.
  render(<ProgressArc progress={Number.NaN} duration={Number.NaN} />);
  expect(screen.getByTestId('progressed')).toHaveTextContent('0:00');
  expect(screen.getByTestId('remaining')).toHaveTextContent('-0:00');
});

test('a NaN duration does not produce a NaN rotation', () => {
  render(<ProgressArc progress={10} duration={Number.NaN} />);
  expect(arc().getAttribute('style')).not.toContain('NaN');
});

test('reports elapsed and remaining from real values', () => {
  render(<ProgressArc progress={67} duration={200} />);
  expect(screen.getByTestId('progressed')).toHaveTextContent('1:07');
  expect(screen.getByTestId('remaining')).toHaveTextContent('-2:13');
});

test('progress beyond duration clamps rather than over-rotating', () => {
  render(<ProgressArc progress={500} duration={200} />);
  expect(arc()).toHaveStyle({ transform: 'rotate(180deg)' });
});
