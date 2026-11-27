import { useCallback, useEffect, useRef, useState } from 'react';
import { loadIframeApi, type YouTubeApi, type YouTubePlayer } from './iframeApi';

export type YouTubeWallpaper = {
  /** False when the API never loaded. Every method is then a safe no-op. */
  available: boolean;
  loadPlaylist(playlistId: string): void;
  nextVideo(): void;
};

const PLAYER_VARS = {
  listType: 'playlist',
  autoplay: 1,
  // Without this the wallpaper freezes on the final frame of the last video.
  // The 2017 playlists are small — `rage` has two — so that is minutes away.
  loop: 1,
  controls: 0,
  disablekb: 1,
  fs: 0,
  iv_load_policy: 3,
  rel: 0,
  modestbranding: 1,
  playsinline: 1,
} as const;

/**
 * Loads a playlist and re-applies shuffle, which loading clears.
 *
 * It deliberately does NOT read getPlaylist() here: that returns nothing until
 * the playlist has actually loaded, so choosing a start index at this point is
 * the naive substitution spec §7.6 warns against. The random start is deferred
 * to a player event.
 */
function applyPlaylist(player: YouTubePlayer, playlistId: string) {
  player.loadPlaylist({ list: playlistId, listType: 'playlist' });
  player.setShuffle(true);
}


/**
 * The muted video wallpaper. Decoupled from audio by design (spec §7.5): it
 * shuffles independently and re-rolls without touching playback.
 *
 * Shuffle is applied on the ready event and re-applied after every
 * loadPlaylist, never on a timer. YouTube documents that shuffle "will not
 * persist if you load or cue a different playlist", which is why the 2017
 * build chased it with a 500ms setTimeout that silently lost the race on a
 * slow connection (spec §5.6).
 */
export function useYouTubePlayer(containerId: string, timeoutMs?: number): YouTubeWallpaper {
  const [available, setAvailable] = useState(false);
  const playerRef = useRef<YouTubePlayer | null>(null);
  const apiRef = useRef<YouTubeApi | null>(null);
  const pendingRandomStartRef = useRef(false);
  const readyRef = useRef(false);
  /**
   * A playlist requested before the player was ready. The real API ignores
   * calls made before its ready event, and the app loads the opening mood's
   * playlist as soon as it mounts — which is almost always before the iframe
   * is live — so without this queue the first wallpaper would simply never
   * appear.
   */
  const queuedPlaylistRef = useRef<string | null>(null);

  /**
   * Replaces the YouTube Data API's pageInfo.totalResults (spec §7.6).
   * getPlaylist() returns nothing until the playlist has loaded, so this is
   * gated on a player event rather than called directly after loadPlaylist —
   * the naive substitution would reintroduce the 2017 race.
   */
  const applyRandomStart = useCallback(() => {
    const player = playerRef.current;
    if (!player || !pendingRandomStartRef.current) return;
    let list: string[] | null = null;
    try {
      list = player.getPlaylist();
    } catch {
      return;
    }
    if (!list || list.length === 0) return;
    pendingRandomStartRef.current = false;
    player.playVideoAt(Math.floor(Math.random() * list.length));
  }, []);

  useEffect(() => {
    let cancelled = false;

    void loadIframeApi(timeoutMs)
      .then((api) => {
        if (cancelled) return;
        const container = document.getElementById(containerId);
        if (!container) return;

        apiRef.current = api;
        playerRef.current = new api.Player(container, {
          playerVars: { ...PLAYER_VARS },
          events: {
            onReady: () => {
              const player = playerRef.current;
              if (!player) return;
              readyRef.current = true;
              // Muted, always: this is a wallpaper, and audio comes from
              // Audius. Muting is also what lets it autoplay at all.
              player.mute();
              player.setShuffle(true);
              const queued = queuedPlaylistRef.current;
              if (queued) {
                queuedPlaylistRef.current = null;
                pendingRandomStartRef.current = true;
                applyPlaylist(player, queued);
              }
            },
            onStateChange: () => {
              // Deliberately does NOT advance on ENDED: a loaded playlist
              // advances by itself, so calling nextVideo() here too would
              // skip every other video.
              applyRandomStart();
            },
          },
        });
        setAvailable(true);
      })
      .catch(() => {
        // Review Focus 2: the wallpaper is absent, and audio plus the
        // visualizer stay fully functional.
        if (!cancelled) setAvailable(false);
      });

    return () => {
      cancelled = true;
      try {
        playerRef.current?.destroy();
      } catch {
        /* a destroyed player is the desired state either way */
      }
      playerRef.current = null;
    };
  }, [containerId, timeoutMs, applyRandomStart]);

  const loadPlaylist = useCallback((playlistId: string) => {
    if (!playlistId) return;
    const player = playerRef.current;
    if (!player || !readyRef.current) {
      queuedPlaylistRef.current = playlistId;
      return;
    }
    pendingRandomStartRef.current = true;
    applyPlaylist(player, playlistId);
  }, []);

  const nextVideo = useCallback(() => {
    playerRef.current?.nextVideo();
  }, []);

  return { available, loadPlaylist, nextVideo };
}
