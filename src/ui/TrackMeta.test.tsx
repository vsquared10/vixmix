import { render, screen } from '@testing-library/react';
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
  expect(screen.getByTestId('album-art')).toHaveStyle({
    backgroundImage: `url(${track.artworkUrl})`,
  });
});

test('falls back to the placeholder when artworkUrl is null', () => {
  render(<TrackMeta track={{ ...track, artworkUrl: null }} />);
  const art = screen.getByTestId('album-art');
  expect(art.getAttribute('style')).toContain('background-image');
  expect(art.getAttribute('style')).not.toContain('null');
});

test('the resting state uses the placeholder rather than a broken image', () => {
  render(<TrackMeta track={null} />);
  expect(screen.getByTestId('album-art').getAttribute('style')).not.toContain('null');
});

test('the album art is decorative, with the title carrying the information', () => {
  render(<TrackMeta track={track} />);
  expect(screen.getByTestId('album-art')).toHaveAttribute('aria-hidden', 'true');
});
