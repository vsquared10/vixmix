# Deploying vixmix

A static site. No server, no API routes, no environment variables, no secrets.

```bash
npm ci
npm run verify      # typecheck, build, then the deployability tests
```

Output is `dist/` — eight files, about 1.2 MB.

## Where it goes

vixmix deploys as **its own Vercel project**, and the portfolio rewrites
`/vixmix` to it. It is deliberately not built by, imported by, or vendored
into the portfolio.

The reason is the one Victor gave: *"I don't want to hinge my entire portfolio
site on a single project's dependency tree or fault tolerance. No single
project should derail visibility of others."* A build failure here must not be
able to fail the portfolio's build, and this project's dependencies — three.js,
React, Meyda — must never enter the portfolio's tree.

In the **portfolio's** `next.config.js`:

```js
module.exports = {
  async rewrites() {
    return [
      { source: '/vixmix', destination: 'https://<vixmix-project>.vercel.app' },
      { source: '/vixmix/:path*', destination: 'https://<vixmix-project>.vercel.app/:path*' },
    ];
  },
};
```

Both entries are needed: the bare `/vixmix` and the `:path*` form. With only
the second, the entry URL itself 404s.

Vercel settings for the vixmix project: framework **Vite**, build command
`npm run build`, output directory `dist`. Nothing else.

## Why `base: './'`

Every asset reference in the build is relative, so the same artifact works at
the project's own `*.vercel.app` origin and under the `/vixmix/` prefix without
rebuilding. An absolute `/assets/...` path would resolve against the
portfolio's root and 404 — which is exactly the class of failure that left the
2017 version unable to render anywhere but its author's machine.

`scripts/check-dist.test.ts` enforces this against the real build output. It
also enforces two things that are easy to get wrong here:

- **`publicDir` is disabled.** Vite's default is `public/`, and in this repo
  that directory is the entire legacy 2017 app. Left at the default, the build
  copied `keys.json` and all 23 retail `.otf` font files into `dist/` — a
  credential leak and a licensing violation, in a folder nobody would think to
  check. Every asset this app uses goes through the bundler instead.
- **No `.otf` ships, and none is tracked.** The 2017 faces (Dharma Gothic C by
  Flat-It, Flama Condensed by Feliciano Type) are commercial desktop fonts
  whose licences cover neither web embedding nor redistribution. They were
  removed from git tracking on 2026-11-26 and `*.otf` / `*.ttf` are
  gitignored; the files remain on disk for reference under the gitignored
  `public/static/03/Fonts/`, which is the only copy. The build ships Big
  Shoulders Display and Barlow Condensed instead, latin subset, self-hosted.

  **Still outstanding:** 22 font blobs remain in git *history* from commits
  predating this change. Untracking stops future distribution but does not
  rewrite the past, so pushing this repository to a public GitHub remote would
  still publish them. Purging them needs a history rewrite
  (`git filter-repo --path-glob '*.otf' --invert-paths`), which rewrites every
  commit hash and is a deliberate, separate decision.

## Verifying a deploy

Serve the build under a path prefix before trusting it — serving from root
will not catch a regression:

```bash
npm run build && mkdir -p /tmp/vx/vixmix && cp -R dist/. /tmp/vx/vixmix/ && (cd /tmp/vx && python3 -m http.server 5399)
```

Then open `http://127.0.0.1:5399/vixmix/` and confirm: the wheel renders, both
custom fonts load, and the network panel shows no 404s.

## Curation

Playlists are read by ID at load time, so adding a song on Audius or a video
on YouTube appears on the next page load — no commit, no redeploy.

The one thing that *does* need a commit is wiring up a new Audius playlist for
the first time: `src/config/moods.ts` ships every `audiusPlaylistId` as an
empty string, which the app renders as "This mood is not curated yet." Paste
the playlist's ID (the short code in its audius.co URL) into the matching
entry.

## Runtime dependencies

Two, both at runtime only, neither with a key or an account:

- **Audius** — `api.audius.co`, for playlist contents and stream URLs. If it
  is down, moods show a load error and the page still works.
- **YouTube IFrame API** — the muted video wallpaper. Routinely blocked by ad
  blockers; when it is, the wallpaper is simply absent and audio and the
  visualizer are unaffected.

There is no analytics, no tracking and no third-party script beyond those two.

## One thing to watch

Audius now advertises an API key and usage plans (free tier: 10 requests/second,
500,000/month). The open REST endpoints this build uses need neither and return
no rate-limit headers — re-verified 2026-11-26. If that changes, it lands on
`trackStreamUrl` behind the `AudioSource` seam in `src/audio/source.ts` and
touches nothing else.
