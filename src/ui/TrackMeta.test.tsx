import { fireEvent, render, screen } from '@testing-library/react';
import { expect, test } from 'vitest';
import type { Track } from '../audius/types';
import { TrackMeta } from './TrackMeta';

const track: Track = {
  id: 'J5NMd',
  title: 'Soulful',
  artist: "L'indécis",
  artworkUrl: 'https://cdn.test/1000x1000.jpg',
  permalink: 'https://audius.co/lindecis/soulful-110195',
  durationSec: 221,
};

test('shows the 2017 resting state before anything is loaded', () => {
  render(<TrackMeta track={null} />);
  expect(screen.getByText('PRESS PLAY')).toBeInTheDocument();
});

test('title and artist both link to the Audius permalink', () => {
  render(<TrackMeta track={track} />);

  for (const name of [/Soulful/, /L'indécis/]) {
    const link = screen.getByRole('link', { name });
    expect(link).toHaveAttribute('href', track.permalink);
    expect(link).toHaveAttribute('target', '_blank');
    expect(link.getAttribute('rel')).toContain('noopener');
  }
});

test('uses the track artwork when present', () => {
  render(<TrackMeta track={track} />);
  expect(screen.getByTestId('album-art')).toHaveAttribute('src', track.artworkUrl!);
});

test('falls back to the placeholder when artworkUrl is null', () => {
  render(<TrackMeta track={{ ...track, artworkUrl: null }} />);
  const src = screen.getByTestId('album-art').getAttribute('src') ?? '';
  expect(src).not.toBe('');
  expect(src).not.toContain('null');
});

test('the resting state uses the placeholder rather than a broken image', () => {
  render(<TrackMeta track={null} />);
  const src = screen.getByTestId('album-art').getAttribute('src') ?? '';
  expect(src).not.toBe('');
  expect(src).not.toContain('null');
});

test('artwork that fails to load falls back to the placeholder', () => {
  // The case a null check cannot reach: Audius serves artwork from creator
  // nodes, which 404 or time out while the track itself still streams. As a
  // CSS background-image this was unreachable — there is no error event for
  // one — so a dead url rendered as a black hole in the middle of the wheel.
  render(<TrackMeta track={track} />);
  const art = screen.getByTestId('album-art');
  expect(art).toHaveAttribute('src', track.artworkUrl!);

  fireEvent.error(art);

  const src = art.getAttribute('src') ?? '';
  expect(src).not.toBe(track.artworkUrl);
  expect(src).not.toContain('null');
});

test('a later track with working artwork is not stuck on the placeholder', () => {
  // Why the failure is remembered as the failed URL rather than a boolean: a
  // flag would latch, and every track after one bad image would show the
  // placeholder for the rest of the session.
  const { rerender } = render(<TrackMeta track={track} />);
  fireEvent.error(screen.getByTestId('album-art'));
  expect(screen.getByTestId('album-art').getAttribute('src')).not.toBe(track.artworkUrl);

  const nextTrack = { ...track, id: 'next', artworkUrl: 'https://example.test/good.jpg' };
  rerender(<TrackMeta track={nextTrack} />);

  expect(screen.getByTestId('album-art')).toHaveAttribute('src', nextTrack.artworkUrl);
});

test('a url that already failed is not requested again', () => {
  // Re-offering a known-dead url flickers the placeholder out and back on
  // every re-render.
  const { rerender } = render(<TrackMeta track={track} />);
  fireEvent.error(screen.getByTestId('album-art'));
  const afterFailure = screen.getByTestId('album-art').getAttribute('src');

  rerender(<TrackMeta track={{ ...track }} />);

  expect(screen.getByTestId('album-art').getAttribute('src')).toBe(afterFailure);
});

test('the album art is decorative, with the title carrying the information', () => {
  render(<TrackMeta track={track} />);
  expect(screen.getByTestId('album-art')).toHaveAttribute('aria-hidden', 'true');
});
