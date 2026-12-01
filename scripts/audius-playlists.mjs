#!/usr/bin/env node
/**
 * Lists an Audius account's playlists with the IDs `src/config/moods.ts` wants.
 *
 *   node scripts/audius-playlists.mjs <handle>
 *   node scripts/audius-playlists.mjs <handle> --fast   (skip the track check)
 *
 * The public playlist URL does not contain the ID the v1 API uses, which is
 * why finding it by hand is annoying: audius.co/<handle>/playlist/<slug> has a
 * slug, and the API wants a hashid like `DOPRl`. This asks the API directly.
 *
 * It also counts PLAYABLE tracks per playlist, applying the same filters as
 * src/audius/client.ts. That distinction matters: a playlist whose only track
 * is stream-gated or deleted has a non-zero track_count but gives the app
 * nothing to play, and the app then says "No tracks in this mood yet" — which
 * looks like a bug and is not one. Stream-gated tracks need request signing
 * that only the official SDK does, and this build has no SDK by design
 * (spec §5.4).
 */

const HOST = 'https://api.audius.co';
const APP_NAME = 'vixmix';

const args = process.argv.slice(2);
const fast = args.includes('--fast');
const handle = args.find((a) => !a.startsWith('-'))?.replace(/^@/, '');

if (!handle) {
  console.error('usage: node scripts/audius-playlists.mjs <handle> [--fast]');
  process.exit(1);
}

async function getJson(path) {
  const url = `${HOST}${path}${path.includes('?') ? '&' : '?'}app_name=${APP_NAME}`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${res.status} ${res.statusText} for ${path}`);
  return res.json();
}

/** Mirrors isPlayable() in src/audius/client.ts. */
const isPlayable = (t) =>
  t.is_streamable !== false &&
  t.is_stream_gated !== true &&
  t.is_delete !== true &&
  typeof t.id === 'string' &&
  t.id.length > 0;

const playlists = await getJson(`/v1/users/handle/${encodeURIComponent(handle)}/playlists`)
  .then((body) => body.data ?? [])
  .catch((error) => {
    console.error(`Could not read playlists for "${handle}": ${error.message}`);
    console.error('Check the handle — it is the name in audius.co/<handle>, not the display name.');
    process.exit(1);
  });

if (playlists.length === 0) {
  console.log(`No playlists found for "${handle}".`);
  process.exit(0);
}

console.log(`\n${playlists.length} playlist(s) for @${handle}:\n`);

for (const playlist of playlists) {
  const id = playlist.id;
  const name = playlist.playlist_name ?? '(untitled)';
  let note = `${playlist.track_count ?? 0} tracks`;

  if (!fast) {
    try {
      const tracks = (await getJson(`/v1/playlists/${id}/tracks`)).data ?? [];
      const playable = tracks.filter(isPlayable).length;
      note =
        playable === tracks.length
          ? `${playable} playable`
          : `${playable} playable of ${tracks.length} — ${tracks.length - playable} gated/deleted`;
      if (playable === 0 && tracks.length > 0) {
        note += '  <-- the app will say "No tracks in this mood yet"';
      }
    } catch (error) {
      note = `could not read tracks: ${error.message}`;
    }
  }

  console.log(`  audiusPlaylistId: '${id}',`.padEnd(38) + `// ${name} — ${note}`);
}

console.log('\nPaste the line you want into the matching mood in src/config/moods.ts.\n');
