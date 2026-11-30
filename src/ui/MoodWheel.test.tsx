import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, test, vi } from 'vitest';
import { MOOD_ORDER, MOODS } from '../config/moods';
import { MoodWheel } from './MoodWheel';

test('renders six tabs using the rescued tab assets', () => {
  render(<MoodWheel active="happy" onSelect={() => undefined} />);

  const tabs = screen.getAllByRole('radio');
  expect(tabs).toHaveLength(6);
  for (const mood of MOOD_ORDER) {
    expect(screen.getByRole('radio', { name: new RegExp(mood, 'i') })).toBeInTheDocument();
  }
});

test('onSelect fires with the mood name', async () => {
  const onSelect = vi.fn();
  render(<MoodWheel active="happy" onSelect={onSelect} />);

  await userEvent.click(screen.getByRole('radio', { name: /chill/i }));

  expect(onSelect).toHaveBeenCalledWith('chill');
});

test('the tabs are real controls, reachable by keyboard', async () => {
  // The 2017 tabs were divs with click handlers, unreachable without a mouse.
  const onSelect = vi.fn();
  render(<MoodWheel active="happy" onSelect={onSelect} />);

  await userEvent.tab();
  await userEvent.keyboard('{Enter}');

  expect(onSelect).toHaveBeenCalled();
});

test('the active mood is marked for assistive technology, not just visually', () => {
  render(<MoodWheel active="sexy" onSelect={() => undefined} />);
  expect(screen.getByRole('radio', { name: /sexy/i })).toHaveAttribute('aria-checked', 'true');
  expect(screen.getByRole('radio', { name: /chill/i })).toHaveAttribute('aria-checked', 'false');
});

test('each wedge carries its 2017 rotation', () => {
  render(<MoodWheel active="happy" onSelect={() => undefined} />);
  for (const mood of MOOD_ORDER) {
    const tab = screen.getByTestId(`mood-tab-${mood}`);
    expect(tab).toHaveStyle({ transform: `rotate(${MOODS[mood].tabRotation}deg)` });
  }
});

test('an uncurated mood is still selectable but says so', () => {
  // spec §7.4 ships placeholder Audius ids, so every mood starts uncurated.
  render(<MoodWheel active="happy" onSelect={() => undefined} unavailable={['rage']} />);
  expect(screen.getByRole('radio', { name: /rage/i })).toHaveAttribute('data-unavailable', 'true');
  expect(screen.getByRole('radio', { name: /chill/i })).toHaveAttribute(
    'data-unavailable',
    'false',
  );
});
