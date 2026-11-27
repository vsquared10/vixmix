import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, test, vi } from 'vitest';
import { Transport } from './Transport';

function setup(overrides: Partial<Parameters<typeof Transport>[0]> = {}) {
  const props = {
    isPlaying: false,
    onToggle: vi.fn(),
    onSkip: vi.fn(),
    onBack: vi.fn(),
    onNextVideo: vi.fn(),
    ...overrides,
  };
  render(<Transport {...props} />);
  return props;
}

test('the play control reflects playback state', () => {
  setup({ isPlaying: false });
  expect(screen.getByRole('button', { name: /play/i })).toBeInTheDocument();
});

test('the control becomes pause while playing', () => {
  setup({ isPlaying: true });
  expect(screen.getByRole('button', { name: /pause/i })).toBeInTheDocument();
});

test('clicking play toggles playback', async () => {
  const { onToggle } = setup();
  await userEvent.click(screen.getByRole('button', { name: /play/i }));
  expect(onToggle).toHaveBeenCalledTimes(1);
});

test('space and enter toggle playback', async () => {
  const { onToggle } = setup();

  await userEvent.keyboard(' ');
  await userEvent.keyboard('{Enter}');

  expect(onToggle).toHaveBeenCalledTimes(2);
});

test('arrow keys skip and rewind', async () => {
  const { onSkip, onBack } = setup();

  await userEvent.keyboard('{ArrowRight}');
  await userEvent.keyboard('{ArrowLeft}');

  expect(onSkip).toHaveBeenCalledTimes(1);
  expect(onBack).toHaveBeenCalledTimes(1);
});

test('a keypress on a focused control does not fire the shortcut twice', async () => {
  // Enter on the focused play button must toggle once, not once for the click
  // and again for the document-level shortcut.
  const { onToggle } = setup();

  screen.getByRole('button', { name: /play/i }).focus();
  await userEvent.keyboard('{Enter}');

  expect(onToggle).toHaveBeenCalledTimes(1);
});

test('skip and rewind buttons call their handlers', async () => {
  const { onSkip, onBack } = setup();

  await userEvent.click(screen.getByRole('button', { name: /next track/i }));
  await userEvent.click(screen.getByRole('button', { name: /previous track/i }));

  expect(onSkip).toHaveBeenCalledTimes(1);
  expect(onBack).toHaveBeenCalledTimes(1);
});

test('NEXT VIDEO re-rolls the wallpaper', async () => {
  const { onNextVideo, onToggle, onSkip } = setup();

  await userEvent.click(screen.getByRole('button', { name: /next video/i }));

  expect(onNextVideo).toHaveBeenCalledTimes(1);
  // spec §7.5: video is decoupled from audio.
  expect(onToggle).not.toHaveBeenCalled();
  expect(onSkip).not.toHaveBeenCalled();
});

test('the heart toggles its own appearance and nothing else', async () => {
  // spec §7.5: it was purely decorative in 2017 and stays that way, since §3
  // forbids persistence. Deliberately ornament, not by accident.
  const { onToggle, onSkip, onBack, onNextVideo } = setup();
  const heart = screen.getByRole('button', { name: /like/i });

  expect(heart).toHaveAttribute('aria-pressed', 'false');
  await userEvent.click(heart);

  expect(heart).toHaveAttribute('aria-pressed', 'true');
  expect(onToggle).not.toHaveBeenCalled();
  expect(onSkip).not.toHaveBeenCalled();
  expect(onBack).not.toHaveBeenCalled();
  expect(onNextVideo).not.toHaveBeenCalled();
});
