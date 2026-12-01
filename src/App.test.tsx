import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import type { Track } from './audius/types';
import { stubAudioContext } from './test/fakeAudioContext';

const fetchPlaylistTracks = vi.hoisted(() => vi.fn());
const loadPlaylist = vi.hoisted(() => vi.fn());
const nextVideo = vi.hoisted(() => vi.fn());
const youtubeAvailable = vi.hoisted(() => ({ value: true }));

vi.mock('./audius/client', () => ({
  fetchPlaylistTracks,
  trackStreamUrl: (id: string) => Promise.resolve(`https://stream.test/${id}`),
}));

vi.mock('./youtube/useYouTubePlayer', () => ({
  useYouTubePlayer: () => ({ available: youtubeAvailable.value, loadPlaylist, nextVideo }),
}));

vi.mock('./config/moods', async () => {
  const actual = await vi.importActual<typeof import('./config/moods')>('./config/moods');
  // EVERY mood is pinned, not just the three these tests name.
  //
  // Overriding a few and letting the rest keep their real values coupled this
  // file to Victor's curation: once the real config was curated and the wheel
  // was reordered, the app opened on a mood no assertion here had arranged,
  // and four tests failed as 5s timeouts pointing at nothing.
  //
  // `rage` is left uncurated on purpose — that is Review Focus 1.
  const MOODS = structuredClone(actual.MOODS);
  for (const mood of actual.MOOD_ORDER) MOODS[mood].audiusPlaylistId = `AUD_${mood}`;
  MOODS.rage.audiusPlaylistId = '';
  return { ...actual, MOODS };
});

const { App } = await import('./App');
const { MOODS, MOOD_ORDER } = await import('./config/moods');

/** The mood the app opens on, derived rather than named: openingMood() takes
 *  the first curated mood in wheel order, so hard-coding it here would break
 *  again the next time the wheel is reordered. */
const OPENING = MOOD_ORDER[0]!;
const OPENING_ID = `AUD_${OPENING}`;

function track(id: string): Track {
  return {
    id,
    title: `Title ${id}`,
    artist: `Artist ${id}`,
    artworkUrl: null,
    permalink: `https://audius.co/x/${id}`,
    durationSec: 120,
  };
}

beforeEach(() => {
  stubAudioContext();
  youtubeAvailable.value = true;
  fetchPlaylistTracks.mockReset();
  loadPlaylist.mockReset();
  nextVideo.mockReset();
  fetchPlaylistTracks.mockImplementation((id: string) =>
    Promise.resolve(id ? [track(`${id}-1`), track(`${id}-2`)] : []),
  );
  vi.stubGlobal('matchMedia', (q: string) => ({
    matches: false,
    media: q,
    addEventListener: () => {},
    removeEventListener: () => {},
    addListener: () => {},
    removeListener: () => {},
    onchange: null,
    dispatchEvent: () => false,
  }));
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

test('selecting a mood loads that mood Audius and YouTube playlists', async () => {
  render(<App />);
  await waitFor(() => expect(fetchPlaylistTracks).toHaveBeenCalled());

  await userEvent.click(screen.getByRole('radio', { name: /chill/i }));

  await waitFor(() => expect(fetchPlaylistTracks).toHaveBeenCalledWith('AUD_chill'));
  expect(loadPlaylist).toHaveBeenCalledWith(MOODS.chill.youtubePlaylistId);
});

test('selecting a mood sets the ring colour to that mood value', async () => {
  render(<App />);
  await userEvent.click(screen.getByRole('radio', { name: /sexy/i }));

  await waitFor(() =>
    expect(screen.getByTestId('ring-fallback')).toHaveAttribute('data-color', MOODS.sexy.color),
  );
});

test('a mood with an empty Audius playlist says so and does not crash', async () => {
  // Review Focus 1: this is the guaranteed first run for every shipped mood.
  render(<App />);
  await userEvent.click(screen.getByRole('radio', { name: /rage/i }));

  await waitFor(() => expect(screen.getByTestId('engine-message')).toBeInTheDocument());
  expect(screen.getByTestId('engine-message').textContent).toMatch(/not curated|no tracks/i);
  // The wheel and transport survive.
  expect(screen.getAllByRole('radio')).toHaveLength(6);
  expect(screen.getByRole('button', { name: /play/i })).toBeInTheDocument();
});

test('an uncurated mood is marked unavailable on the wheel', async () => {
  render(<App />);
  await waitFor(() =>
    expect(screen.getByRole('radio', { name: /rage/i })).toHaveAttribute(
      'data-unavailable',
      'true',
    ),
  );
  expect(screen.getByRole('radio', { name: /chill/i })).toHaveAttribute(
    'data-unavailable',
    'false',
  );
});

test('other moods still work after one fails to load', async () => {
  // Review Focus 1
  fetchPlaylistTracks.mockImplementation((id: string) =>
    id === OPENING_ID ? Promise.reject(new Error('429')) : Promise.resolve([track('ok')]),
  );
  render(<App />);
  await waitFor(() => expect(screen.getByTestId('engine-message')).toBeInTheDocument());

  await userEvent.click(screen.getByRole('radio', { name: /chill/i }));

  await waitFor(() => expect(screen.getByText(/Title ok/)).toBeInTheDocument());
  expect(screen.queryByTestId('engine-message')).not.toBeInTheDocument();
});

test('a throttled or rejected playlist reads as an error, not as an empty mood', async () => {
  fetchPlaylistTracks.mockImplementation(() => Promise.reject(new Error('429')));
  render(<App />);

  await waitFor(() => expect(screen.getByTestId('engine-message')).toBeInTheDocument());
  expect(screen.getByTestId('engine-message').textContent).toMatch(/could not load|try again/i);
});

test('the video layer sits beneath the visualizer, which sits beneath the controls', async () => {
  // spec §7.1 layer order. The visualizer lives inside the wheel frame so it
  // stays concentric with the wheel, so the order is expressed as: the video
  // precedes the UI, and within the frame the ring precedes the controls.
  // The blend mode itself is asserted in the stylesheet contract test,
  // because jsdom applies no CSS.
  render(<App />);

  const player = document.getElementById('player')!;
  const ui = screen.getByTestId('ui-layer');
  const visualizer = screen.getByTestId('visualizer-layer');
  const controller = document.querySelector('.track_controller')!;

  expect(player.compareDocumentPosition(ui) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  expect(ui.contains(visualizer)).toBe(true);
  expect(
    visualizer.compareDocumentPosition(controller) & Node.DOCUMENT_POSITION_FOLLOWING,
  ).toBeTruthy();
});

test('the mood wedges do not paint over the progress arc', async () => {
  // 2017 markup order was: six mood tabs, THEN #progress_bar. Rendering the
  // arc first puts 120 degrees of opaque wedge on top of it.
  render(<App />);
  const wheel = await screen.findByRole('radiogroup');
  const arc = screen.getByTestId('progress-pie').closest('#progress_bar')!;

  expect(wheel.compareDocumentPosition(arc) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
});

test('the visualizer is concentric with the wheel, not with the page', async () => {
  // The footer and the status message sit in normal flow below the wheel, so
  // a viewport-centred canvas is centred ~25px below the wheel's own centre.
  render(<App />);
  const frame = document.querySelector('.wheel_frame')!;
  const visualizer = screen.getByTestId('visualizer-layer');

  expect(frame.contains(visualizer)).toBe(true);
});

test('audio and the ring still mount when the YouTube API is unavailable', async () => {
  // Review Focus 2: ad blockers routinely block youtube.com/iframe_api.
  youtubeAvailable.value = false;
  render(<App />);

  await waitFor(() =>
    expect(screen.getByText(new RegExp(`Title ${OPENING_ID}-[12]`))).toBeInTheDocument(),
  );
  expect(screen.getByTestId('ring-fallback')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: /play/i })).toBeInTheDocument();
});

test('NEXT VIDEO re-rolls the wallpaper without changing the track', async () => {
  render(<App />);
  await waitFor(() =>
    expect(screen.getByText(new RegExp(`Title ${OPENING_ID}-`))).toBeInTheDocument(),
  );
  const before = screen.getByText(new RegExp(`Title ${OPENING_ID}-`)).textContent;

  await userEvent.click(screen.getByRole('button', { name: /next video/i }));

  expect(nextVideo).toHaveBeenCalledTimes(1);
  expect(screen.getByText(new RegExp(`Title ${OPENING_ID}-`)).textContent).toBe(before);
});

test('the opening mood loads without any interaction', async () => {
  render(<App />);
  await waitFor(() => expect(fetchPlaylistTracks).toHaveBeenCalledWith(OPENING_ID));
  expect(loadPlaylist).toHaveBeenCalledWith(MOODS[OPENING].youtubePlaylistId);
});
