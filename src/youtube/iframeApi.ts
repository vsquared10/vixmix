/**
 * A minimal, local declaration of the slice of the YouTube IFrame Player API
 * this app uses. Declared here rather than taken from @types/youtube because
 * seven methods do not justify a dependency, and writing them out documents
 * exactly how far the integration reaches.
 *
 * Note what is absent: there is no way to read audio samples or frame data
 * from this API (spec §5.2). The wallpaper can never feed the visualizer.
 */
export type PlaylistOptions = {
  list: string;
  listType: 'playlist';
  index?: number;
  startSeconds?: number;
};

export type YouTubePlayer = {
  loadPlaylist(options: PlaylistOptions): void;
  playVideoAt(index: number): void;
  setShuffle(shuffle: boolean): void;
  /** Returns nothing until a playlist has actually loaded. */
  getPlaylist(): string[] | null;
  getPlaylistIndex(): number;
  nextVideo(): void;
  mute(): void;
  destroy(): void;
};

export type PlayerConfig = {
  playerVars?: Record<string, string | number>;
  events?: {
    onReady?: (event: { target: YouTubePlayer }) => void;
    onStateChange?: (event: { data: number }) => void;
    onError?: (event: { data: number }) => void;
  };
};

export type YouTubeApi = {
  Player: new (element: string | HTMLElement, config: PlayerConfig) => YouTubePlayer;
  PlayerState: Record<string, number>;
};

const SCRIPT_SRC = 'https://www.youtube.com/iframe_api';
const DEFAULT_TIMEOUT_MS = 5000;

declare global {
  interface Window {
    YT?: YouTubeApi;
    onYouTubeIframeAPIReady?: () => void;
  }
}

let pending: Promise<YouTubeApi> | null = null;

/**
 * Resolves with the API, or rejects.
 *
 * The rejection is the point (Review Focus 2): ad blockers routinely block
 * youtube.com/iframe_api, and the 2017 build simply waited forever, leaving a
 * blank background and no indication why. Here a failure is a definite answer
 * the caller can degrade on, from either `onerror` or the timeout — needed
 * because a blocked request often produces neither event.
 */
export function loadIframeApi(timeoutMs: number = DEFAULT_TIMEOUT_MS): Promise<YouTubeApi> {
  if (window.YT?.Player) return Promise.resolve(window.YT);
  if (pending) return pending;

  pending = new Promise<YouTubeApi>((resolve, reject) => {
    let settled = false;
    const timer = setTimeout(() => {
      if (settled) return;
      settled = true;
      pending = null;
      reject(new Error(`YouTube IFrame API did not load within ${timeoutMs}ms`));
    }, timeoutMs);

    const finish = () => {
      if (settled) return;
      const api = window.YT;
      if (!api?.Player) return;
      settled = true;
      clearTimeout(timer);
      resolve(api);
    };

    window.onYouTubeIframeAPIReady = finish;

    const script = document.createElement('script');
    script.src = SCRIPT_SRC;
    script.async = true;
    script.onerror = () => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      pending = null;
      reject(new Error('YouTube IFrame API script failed to load'));
    };
    document.head.appendChild(script);
  });

  return pending;
}

/** Test seam: the module-level cache would otherwise leak between cases. */
export function __resetIframeApiCache() {
  pending = null;
}
