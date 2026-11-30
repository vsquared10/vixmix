// @vitest-environment node
//
// Runs in the node environment on purpose. This file asserts on
// `access-control-allow-origin`, which a browser deliberately hides from
// JavaScript: it is not a CORS-safelisted response header, so it is consumed
// by the browser's own CORS check and `headers.get()` returns null for it.
// Under jsdom the assertion therefore cannot pass no matter what the server
// sends. Node exposes the real response headers, which is what lets this file
// verify what the server actually did.
//
// Opt in with VIXMIX_LIVE=1 so CI never depends on a third party.
import { expect, test } from 'vitest';
import { fetchPlaylistTracks, trackStreamUrl } from './client';

const live = test.skipIf(!process.env.VIXMIX_LIVE);

/**
 * The single assumption the whole architecture rests on (spec §5.4): CORS must
 * survive every hop of the stream redirect chain. If it did not,
 * `createMediaElementSource` would hand the visualizer an analyser full of
 * zeros and the product's core feature would be silently dead — no error, no
 * blank screen, just a flat ring.
 */
live(
  'stream URL survives the redirect chain with CORS and Range intact',
  { timeout: 30_000 },
  async () => {
    const tracks = await fetchPlaylistTracks('Dv9QV');
    expect(tracks.length).toBeGreaterThan(0);

    const res = await fetch(await trackStreamUrl(tracks[0]!.id), {
      headers: { Origin: 'https://example.com', Range: 'bytes=0-1023' },
    });

    expect(res.status).toBe(206);
    expect(res.headers.get('content-type')).toContain('audio/mpeg');
    expect(res.headers.get('access-control-allow-origin')).toBe('*');
    // Range support is what makes seeking work, not just playing.
    expect(res.headers.get('content-range')).toMatch(/^bytes 0-1023\/\d+$/);

    await res.body?.cancel();
  },
);

live('a real playlist yields playable, fully-populated tracks', { timeout: 30_000 }, async () => {
  const tracks = await fetchPlaylistTracks('Dv9QV');

  expect(tracks.length).toBeGreaterThan(0);
  for (const t of tracks) {
    expect(t.id).toBeTruthy();
    expect(t.title).toBeTruthy();
    expect(t.artist).toBeTruthy();
    expect(t.durationSec).toBeGreaterThan(0);
    expect(t.permalink).toMatch(/^https:\/\/audius\.co\//);
  }
});
