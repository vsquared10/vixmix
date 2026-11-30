import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import fixture from './__fixtures__/playlist-tracks.json';

/**
 * Host resolution is cached for the session by design, so each test imports a
 * fresh module instance rather than exposing a reset hook from production code.
 */
async function freshClient() {
  vi.resetModules();
  return import('./client');
}

type FetchHandler = (url: string) => Response | Promise<Response>;

function mockFetch(handler: FetchHandler) {
  const spy = vi.fn((input: RequestInfo | URL) => Promise.resolve(handler(String(input))));
  vi.stubGlobal('fetch', spy);
  return spy;
}

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

const HOST_LIST = json({ data: ['https://api.audius.co'] });

beforeEach(() => vi.unstubAllGlobals());
afterEach(() => vi.unstubAllGlobals());

test('maps an Audius track payload to Track and picks the 1000x1000 artwork', async () => {
  mockFetch((url) => (url === 'https://api.audius.co' ? HOST_LIST : json(fixture)));
  const { fetchPlaylistTracks } = await freshClient();

  const tracks = await fetchPlaylistTracks('Dv9QV');
  const first = tracks[0]!;

  expect(first.id).toBe('J5NMd');
  expect(first.title).toBe('Soulful');
  expect(first.artist).toBe("L'indécis");
  expect(first.durationSec).toBe(221);
  expect(first.artworkUrl).toContain('1000x1000.jpg');
});

test('permalink is an absolute audius.co URL, not the bare path', async () => {
  mockFetch((url) => (url === 'https://api.audius.co' ? HOST_LIST : json(fixture)));
  const { fetchPlaylistTracks } = await freshClient();

  const [first] = await fetchPlaylistTracks('Dv9QV');

  expect(first!.permalink).toBe('https://audius.co/lindecis/soulful-110195');
});

test('a hostile permalink cannot become the href of a link', async () => {
  // permalink is API-supplied and goes straight into an anchor's href. A
  // `javascript:` or off-site absolute value would survive `new URL(p, base)`.
  const payload = {
    data: [
      { ...(fixture.data[0] as object), id: 'a', permalink: 'javascript:alert(1)' },
      { ...(fixture.data[0] as object), id: 'b', permalink: 'https://evil.test/phish' },
    ],
  };
  mockFetch((url) => (url === 'https://api.audius.co' ? HOST_LIST : json(payload)));
  const { fetchPlaylistTracks } = await freshClient();

  for (const track of await fetchPlaylistTracks('Dv9QV')) {
    expect(track.permalink.startsWith('https://audius.co/')).toBe(true);
  }
});

test('artworkUrl is null when artwork is absent', async () => {
  const payload = { data: [{ ...(fixture.data[0] as object), artwork: null }] };
  mockFetch((url) => (url === 'https://api.audius.co' ? HOST_LIST : json(payload)));
  const { fetchPlaylistTracks } = await freshClient();

  const [first] = await fetchPlaylistTracks('Dv9QV');

  expect(first!.artworkUrl).toBeNull();
});

test('returns [] for a playlist id that 404s', async () => {
  mockFetch((url) => (url === 'https://api.audius.co' ? HOST_LIST : json({ data: [] }, 404)));
  const { fetchPlaylistTracks } = await freshClient();

  await expect(fetchPlaylistTracks('nope!')).resolves.toEqual([]);
});

test('returns [] for a playlist with no tracks', async () => {
  mockFetch((url) => (url === 'https://api.audius.co' ? HOST_LIST : json({ data: [] })));
  const { fetchPlaylistTracks } = await freshClient();

  await expect(fetchPlaylistTracks('Dv9QV')).resolves.toEqual([]);
});

test('returns [] for a placeholder playlist id without calling the network', async () => {
  const spy = mockFetch(() => json({ data: [] }));
  const { fetchPlaylistTracks } = await freshClient();

  await expect(fetchPlaylistTracks('')).resolves.toEqual([]);
  await expect(fetchPlaylistTracks('   ')).resolves.toEqual([]);
  expect(spy).not.toHaveBeenCalled();
});

test('throws on network failure', async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn((input: RequestInfo | URL) =>
      String(input) === 'https://api.audius.co'
        ? Promise.resolve(HOST_LIST.clone())
        : Promise.reject(new TypeError('Failed to fetch')),
    ),
  );
  const { fetchPlaylistTracks } = await freshClient();

  await expect(fetchPlaylistTracks('Dv9QV')).rejects.toThrow();
});

test('a 429 from the playlist endpoint throws rather than resolving []', async () => {
  mockFetch((url) =>
    url === 'https://api.audius.co' ? HOST_LIST : json({ error: 'slow down' }, 429),
  );
  const { fetchPlaylistTracks } = await freshClient();

  await expect(fetchPlaylistTracks('Dv9QV')).rejects.toThrow(/429/);
});

test('a 401 from the playlist endpoint throws rather than resolving []', async () => {
  mockFetch((url) => (url === 'https://api.audius.co' ? HOST_LIST : json({ error: 'nope' }, 401)));
  const { fetchPlaylistTracks } = await freshClient();

  await expect(fetchPlaylistTracks('Dv9QV')).rejects.toThrow(/401/);
});

test('skips tracks that cannot actually be streamed', async () => {
  const base = fixture.data[0] as Record<string, unknown>;
  const payload = {
    data: [
      { ...base, id: 'ok1' },
      { ...base, id: 'gated', is_stream_gated: true },
      { ...base, id: 'unstreamable', is_streamable: false },
      { ...base, id: 'deleted', is_delete: true },
    ],
  };
  mockFetch((url) => (url === 'https://api.audius.co' ? HOST_LIST : json(payload)));
  const { fetchPlaylistTracks } = await freshClient();

  const ids = (await fetchPlaylistTracks('Dv9QV')).map((t) => t.id);

  expect(ids).toEqual(['ok1']);
});

test('host resolution falls back to api.audius.co when the list is unreachable', async () => {
  const seen: string[] = [];
  vi.stubGlobal(
    'fetch',
    vi.fn((input: RequestInfo | URL) => {
      const url = String(input);
      seen.push(url);
      if (url === 'https://api.audius.co') return Promise.reject(new TypeError('offline'));
      return Promise.resolve(json(fixture));
    }),
  );
  const { fetchPlaylistTracks } = await freshClient();

  await fetchPlaylistTracks('Dv9QV');

  expect(seen.some((u) => u.startsWith('https://api.audius.co/v1/playlists/'))).toBe(true);
});

test('host resolution happens once across repeated calls', async () => {
  const spy = mockFetch((url) =>
    url === 'https://api.audius.co' ? HOST_LIST.clone() : json(fixture),
  );
  const { fetchPlaylistTracks, trackStreamUrl } = await freshClient();

  await fetchPlaylistTracks('Dv9QV');
  await fetchPlaylistTracks('Dv9QV');
  await trackStreamUrl('J5NMd');

  const discoveryCalls = spy.mock.calls.filter(([u]) => String(u) === 'https://api.audius.co');
  expect(discoveryCalls).toHaveLength(1);
});

test('trackStreamUrl includes app_name=vixmix', async () => {
  mockFetch(() => HOST_LIST.clone());
  const { trackStreamUrl } = await freshClient();

  const url = await trackStreamUrl('J5NMd');

  expect(url).toBe('https://api.audius.co/v1/tracks/J5NMd/stream?app_name=vixmix');
});
