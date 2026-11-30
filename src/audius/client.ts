import { AudiusError, type Track } from './types';

const DISCOVERY_URL = 'https://api.audius.co';
const FALLBACK_HOST = 'https://api.audius.co';
const APP_NAME = 'vixmix';
const PERMALINK_ORIGIN = 'https://audius.co';

/**
 * Audius returns a list of hosts from its discovery endpoint. As of 2026-11-26
 * that list holds exactly one entry — the gateway itself — but the indirection
 * is the documented mechanism and may widen again, so it is honoured and then
 * cached for the session. Discovery failure is never fatal: it falls back to
 * the known host, because an unreachable host list must not take the app down
 * when the host it would have named is reachable.
 */
let hostPromise: Promise<string> | null = null;

async function resolveHost(): Promise<string> {
  hostPromise ??= (async () => {
    try {
      const res = await fetch(DISCOVERY_URL);
      if (!res.ok) return FALLBACK_HOST;
      const body: unknown = await res.json();
      const hosts = (body as { data?: unknown })?.data;
      if (Array.isArray(hosts)) {
        const first = hosts.find(
          (h): h is string => typeof h === 'string' && h.startsWith('https://'),
        );
        if (first) return first.replace(/\/+$/, '');
      }
      return FALLBACK_HOST;
    } catch {
      return FALLBACK_HOST;
    }
  })();
  return hostPromise;
}

type RawTrack = {
  id?: unknown;
  title?: unknown;
  duration?: unknown;
  permalink?: unknown;
  artwork?: Record<string, unknown> | null;
  user?: { name?: unknown; handle?: unknown } | null;
  is_streamable?: unknown;
  is_stream_gated?: unknown;
  is_delete?: unknown;
};

/**
 * A track the page cannot actually play is worse than a missing track: it
 * stalls the transport on a dead URL. Stream-gated tracks are the important
 * case — unlocking them needs request signing that only the official SDK does,
 * and this build deliberately has no SDK (spec §5.4).
 */
function isPlayable(raw: RawTrack): boolean {
  if (raw.is_streamable === false) return false;
  if (raw.is_stream_gated === true) return false;
  if (raw.is_delete === true) return false;
  return typeof raw.id === 'string' && raw.id.length > 0;
}

function pickArtwork(artwork: RawTrack['artwork']): string | null {
  if (!artwork) return null;
  for (const size of ['1000x1000', '480x480', '150x150']) {
    const url = artwork[size];
    if (typeof url === 'string' && url.length > 0) return url;
  }
  return null;
}

/**
 * The permalink is API-supplied and ends up as an anchor's href, so it is
 * resolved and then checked against the expected origin. `new URL(value, base)`
 * alone is not enough: an absolute `https://evil.test/...` or a
 * `javascript:` value would pass straight through it.
 */
function toPermalink(value: unknown): string {
  const origin = PERMALINK_ORIGIN;
  const fallback = `${origin}/`;
  if (typeof value !== 'string' || value.length === 0) return fallback;
  try {
    const url = new URL(value, origin);
    return url.origin === origin ? url.href : fallback;
  } catch {
    return fallback;
  }
}

function toTrack(raw: RawTrack): Track {
  return {
    id: String(raw.id),
    title: typeof raw.title === 'string' && raw.title ? raw.title : 'Untitled',
    artist: typeof raw.user?.name === 'string' && raw.user.name ? raw.user.name : 'Unknown artist',
    artworkUrl: pickArtwork(raw.artwork),
    permalink: toPermalink(raw.permalink),
    durationSec:
      typeof raw.duration === 'number' && Number.isFinite(raw.duration) ? raw.duration : 0,
  };
}

/**
 * Resolves to `[]` for a playlist that is empty, unknown, or still a
 * placeholder — the spec ships placeholder IDs by design (§7.4), so an empty
 * mood is an expected state, not an error.
 *
 * It does NOT swallow throttling or auth failures. A 429 or 401 rendered as an
 * empty playlist would look identical to "Victor has not curated this mood
 * yet", which is the one way this function could lie to its caller.
 */
export async function fetchPlaylistTracks(playlistId: string): Promise<Track[]> {
  if (!playlistId.trim()) return [];

  const host = await resolveHost();
  const url = `${host}/v1/playlists/${encodeURIComponent(playlistId)}/tracks?app_name=${APP_NAME}`;
  const res = await fetch(url);

  if (res.status === 404) return [];
  if (!res.ok) {
    throw new AudiusError(res.status, `Audius playlist request failed with ${res.status}`);
  }

  const body: unknown = await res.json();
  const raw = (body as { data?: unknown })?.data;
  if (!Array.isArray(raw)) return [];

  return raw
    .filter((t): t is RawTrack => typeof t === 'object' && t !== null)
    .filter(isPlayable)
    .map(toTrack);
}

/**
 * The URL an `<audio>` element loads. Not fetched here: the element performs
 * the request itself so that it owns buffering and Range seeking, and so that
 * the response reaches `createMediaElementSource` rather than this module.
 */
export async function trackStreamUrl(trackId: string): Promise<string> {
  const host = await resolveHost();
  return `${host}/v1/tracks/${encodeURIComponent(trackId)}/stream?app_name=${APP_NAME}`;
}

export { AudiusError } from './types';
export type { Track } from './types';
