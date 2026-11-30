import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, expect, test, vi } from 'vitest';
import { ProgressArc } from './ProgressArc';

const arc = () => screen.getByTestId('progress-pie');

test('rotation is 0deg at progress 0', () => {
  render(<ProgressArc progress={0} duration={200} onSeek={() => {}} />);
  expect(arc()).toHaveStyle({ transform: 'rotate(0deg)' });
});

test('rotation is 180deg at completion', () => {
  // The 2017 arc swept ratio * 180 degrees across a half-clipped circle.
  render(<ProgressArc progress={200} duration={200} onSeek={() => {}} />);
  expect(arc()).toHaveStyle({ transform: 'rotate(180deg)' });
});

test('rotation is 90deg at the halfway point', () => {
  render(<ProgressArc progress={100} duration={200} onSeek={() => {}} />);
  expect(arc()).toHaveStyle({ transform: 'rotate(90deg)' });
});

test('shows 0:00 and -0:00 while duration is NaN', () => {
  // Review Focus 5: duration is NaN until metadata loads.
  render(<ProgressArc progress={Number.NaN} duration={Number.NaN} onSeek={() => {}} />);
  expect(screen.getByTestId('progressed')).toHaveTextContent('0:00');
  expect(screen.getByTestId('remaining')).toHaveTextContent('-0:00');
});

test('a NaN duration does not produce a NaN rotation', () => {
  render(<ProgressArc progress={10} duration={Number.NaN} onSeek={() => {}} />);
  expect(arc().getAttribute('style')).not.toContain('NaN');
});

test('reports elapsed and remaining from real values', () => {
  render(<ProgressArc progress={67} duration={200} onSeek={() => {}} />);
  expect(screen.getByTestId('progressed')).toHaveTextContent('1:07');
  expect(screen.getByTestId('remaining')).toHaveTextContent('-2:13');
});

test('progress beyond duration clamps rather than over-rotating', () => {
  render(<ProgressArc progress={500} duration={200} onSeek={() => {}} />);
  expect(arc()).toHaveStyle({ transform: 'rotate(180deg)' });
});

// ---- tap to seek ----

/** jsdom gives every element a zero-size rect, which the geometry correctly
 *  rejects. Standing in the wheel's real 400px footprint is what makes these
 *  exercise the mapping rather than the guard. */
function placeWheel(left = 0, top = 0, size = 400) {
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockReturnValue({
    left,
    top,
    width: size,
    height: size,
    right: left + size,
    bottom: top + size,
    x: left,
    y: top,
    toJSON: () => ({}),
  } as DOMRect);
  return { cx: left + size / 2, cy: top + size / 2 };
}

afterEach(() => vi.restoreAllMocks());

test('a tap on the left of the arc seeks to that position', async () => {
  const onSeek = vi.fn();
  const { cx, cy } = placeWheel();
  render(<ProgressArc progress={0} duration={200} onSeek={onSeek} />);

  // Nine o'clock, mid-band: the halfway point of the sweep.
  await userEvent.pointer({
    target: screen.getByTestId('seek-zone'),
    coords: { clientX: cx - 185, clientY: cy },
    keys: '[MouseLeft]',
  });

  expect(onSeek).toHaveBeenCalledTimes(1);
  expect(onSeek).toHaveBeenCalledWith(expect.closeTo(0.5, 2));
});

test('a tap on the right half does not seek, because the mood wedges live there', async () => {
  const onSeek = vi.fn();
  const { cx, cy } = placeWheel();
  render(<ProgressArc progress={0} duration={200} onSeek={onSeek} />);

  await userEvent.pointer({
    target: screen.getByTestId('seek-zone'),
    coords: { clientX: cx + 185, clientY: cy },
    keys: '[MouseLeft]',
  });

  expect(onSeek).not.toHaveBeenCalled();
});

test('a tap in the middle of the wheel does not seek', async () => {
  const onSeek = vi.fn();
  const { cx, cy } = placeWheel();
  render(<ProgressArc progress={0} duration={200} onSeek={onSeek} />);

  await userEvent.pointer({
    target: screen.getByTestId('seek-zone'),
    coords: { clientX: cx - 20, clientY: cy },
    keys: '[MouseLeft]',
  });

  expect(onSeek).not.toHaveBeenCalled();
});

test('the seek zone is decorative to assistive technology', () => {
  // It duplicates no information, and it is not a focusable control: the
  // keyboard route to moving through a track is the transport, not this.
  const { cx, cy } = placeWheel();
  void cx;
  void cy;
  render(<ProgressArc progress={0} duration={200} onSeek={() => {}} />);
  expect(screen.getByTestId('seek-zone')).toHaveAttribute('aria-hidden', 'true');
});
