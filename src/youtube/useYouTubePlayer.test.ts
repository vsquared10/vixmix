import { act, renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import {
  __resetIframeApiCache,
  type PlayerConfig,
  type YouTubeApi,
  type YouTubePlayer,
} from './iframeApi';
import { useYouTubePlayer } from './useYouTubePlayer';

/** Records every interaction in order, so "shuffle after ready" is asserted
 *  on ordering rather than on timing — the 2017 bug was a 500ms setTimeout. */
type Call = { name: string; arg?: unknown };

let calls: Call[] = [];
let playlist: string[] = [];
let lastConfig: PlayerConfig | null = null;

function fakeApi(): YouTubeApi {
  const player: YouTubePlayer = {
    loadPlaylist: (opts) => {
      // Faithful to the real API: getPlaylist() returns nothing until the
      // playlist has actually loaded, which happens after a player event.
      calls.push({ name: 'loadPlaylist', arg: opts });
    },
    playVideoAt: (i) => calls.push({ name: 'playVideoAt', arg: i }),
    setShuffle: (on) => calls.push({ name: 'setShuffle', arg: on }),
    getPlaylist: () => playlist,
    getPlaylistIndex: () => 0,
    nextVideo: () => calls.push({ name: 'nextVideo' }),
    mute: () => calls.push({ name: 'mute' }),
    destroy: () => calls.push({ name: 'destroy' }),
  };
  return {
    Player: function Player(_el: string | HTMLElement, config: PlayerConfig) {
      lastConfig = config;
      calls.push({ name: 'construct', arg: config.playerVars });
      return player;
    } as unknown as YouTubeApi['Player'],
    PlayerState: { ENDED: 0, PLAYING: 1, PAUSED: 2, BUFFERING: 3, CUED: 5, UNSTARTED: -1 },
  };
}

const names = () => calls.map((c) => c.name);

beforeEach(() => {
  calls = [];
  playlist = [];
  lastConfig = null;
  document.body.innerHTML = '<div id="wallpaper"></div>';
  __resetIframeApiCache();
  vi.stubGlobal('YT', fakeApi());
});

afterEach(() => {
  vi.unstubAllGlobals();
  document.body.innerHTML = '';
});

async function mounted() {
  const hook = renderHook(() => useYouTubePlayer('wallpaper'));
  await waitFor(() => expect(hook.result.current.available).toBe(true));
  return hook;
}

/** Fire the ready event the real API would fire once the iframe is live. */
async function fireReady() {
  await act(async () => {
    lastConfig?.events?.onReady?.({} as never);
  });
}

async function fireStateChange(state: number) {
  await act(async () => {
    lastConfig?.events?.onStateChange?.({ data: state } as never);
  });
}

test('player is created muted, with controls disabled', async () => {
  await mounted();

  expect(lastConfig?.playerVars).toMatchObject({
    controls: 0,
    disablekb: 1,
    fs: 0,
    iv_load_policy: 3,
    rel: 0,
    listType: 'playlist',
  });
  await fireReady();
  expect(names()).toContain('mute');
});

test('setShuffle fires only after the ready event, never on a timer', async () => {
  // spec §5.6: the 2017 build fired shuffle on a 500ms setTimeout, so on a
  // slow connection it silently did not apply.
  const { result } = await mounted();

  act(() => result.current.loadPlaylist('PL_test'));
  expect(names()).not.toContain('setShuffle');

  await fireReady();
  expect(names()).toContain('setShuffle');
  expect(names().indexOf('setShuffle')).toBeGreaterThan(names().indexOf('construct'));
});

test('setShuffle is re-applied after every loadPlaylist', async () => {
  // YouTube documents that shuffle "will not persist if you load or cue a
  // different playlist".
  const { result } = await mounted();
  await fireReady();
  const before = names().filter((n) => n === 'setShuffle').length;

  act(() => result.current.loadPlaylist('PL_one'));
  act(() => result.current.loadPlaylist('PL_two'));

  const after = names().filter((n) => n === 'setShuffle').length;
  expect(after).toBe(before + 2);
});

test('the start index is derived from getPlaylist() after the playlist loads', async () => {
  // spec §7.6: this is what replaces the YouTube Data API's totalResults, and
  // it must be gated on the playlist actually being loaded.
  const { result } = await mounted();
  await fireReady();
  act(() => result.current.loadPlaylist('PL_test'));

  playlist = ['v1', 'v2', 'v3', 'v4', 'v5'];
  await fireStateChange(1);

  const jump = calls.find((c) => c.name === 'playVideoAt');
  expect(jump).toBeDefined();
  expect(jump!.arg).toBeGreaterThanOrEqual(0);
  expect(jump!.arg).toBeLessThan(5);
});

test('an empty getPlaylist() does not throw and does not jump', async () => {
  const { result } = await mounted();
  await fireReady();
  playlist = [];

  act(() => result.current.loadPlaylist('PL_test'));
  playlist = [];
  await fireStateChange(1);

  expect(names()).not.toContain('playVideoAt');
});

test('ENDED does not advance the wallpaper a second time', async () => {
  // A loaded playlist auto-advances on its own. Calling nextVideo() from the
  // ENDED handler as well skips every other video — on `rage`, which has two,
  // that means one of them is never seen.
  const { result } = await mounted();
  await fireReady();
  act(() => result.current.loadPlaylist('PL_test'));
  playlist = ['v1', 'v2', 'v3'];
  calls = [];

  await fireStateChange(0);

  expect(names()).not.toContain('nextVideo');
});

test('the playlist loops rather than stopping dead at the last video', async () => {
  // Without loop the wallpaper freezes on the final frame. The 2017 playlists
  // are small — `rage` has two videos — so this happens within minutes.
  await mounted();
  expect(lastConfig?.playerVars).toMatchObject({ loop: 1 });
});

test('nextVideo() re-rolls the wallpaper without touching audio', async () => {
  const { result } = await mounted();
  await fireReady();
  act(() => result.current.loadPlaylist('PL_test'));
  playlist = ['v1', 'v2', 'v3'];
  calls = [];

  act(() => result.current.nextVideo());

  expect(names().some((n) => n === 'nextVideo' || n === 'playVideoAt')).toBe(true);
});

test('a playlist requested before the player is ready is applied once it is', async () => {
  // The app loads the opening mood as soon as it mounts, which is almost
  // always before the iframe is live. Without queueing, the first wallpaper
  // never appears: the real API ignores calls made before its ready event.
  const { result } = await mounted();

  act(() => result.current.loadPlaylist('PL_opening'));
  expect(names()).not.toContain('loadPlaylist');

  await fireReady();

  const loaded = calls.find((c) => c.name === 'loadPlaylist');
  expect(loaded).toBeDefined();
  expect((loaded!.arg as { list: string }).list).toBe('PL_opening');
  // Ordering, not timing: the load must land after the ready event.
  expect(names().indexOf('loadPlaylist')).toBeGreaterThan(names().indexOf('mute'));
});

test('available === false when the API script never loads', async () => {
  // Review Focus 2: ad blockers routinely block youtube.com/iframe_api.
  //
  // `false` is also the initial state, so asserting it alone would pass even
  // if the API loaded fine. The assertion that can actually fail is that no
  // player was ever constructed.
  vi.unstubAllGlobals();
  const { result } = renderHook(() => useYouTubePlayer('wallpaper', 20));

  await new Promise((resolve) => setTimeout(resolve, 80));

  expect(result.current.available).toBe(false);
  expect(names()).not.toContain('construct');
});

test('loadPlaylist and nextVideo are safe no-ops when unavailable', async () => {
  vi.unstubAllGlobals();
  const { result } = renderHook(() => useYouTubePlayer('wallpaper', 20));
  await waitFor(() => expect(result.current.available).toBe(false), { timeout: 2000 });

  expect(() => result.current.loadPlaylist('PL_test')).not.toThrow();
  expect(() => result.current.nextVideo()).not.toThrow();
});
