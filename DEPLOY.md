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

In the **portfolio's** `next.config.ts` (Next 16, App Router):

```ts
const VIXMIX = "https://<vixmix-project>.vercel.app";

const nextConfig: NextConfig = {
  // ...whatever is already there

  skipTrailingSlashRedirect: true,

  async redirects() {
    return [{ source: "/vixmix", destination: "/vixmix/", permanent: false }];
  },

  async rewrites() {
    return [
      { source: "/vixmix/", destination: `${VIXMIX}/` },
      { source: "/vixmix/:path*", destination: `${VIXMIX}/:path*` },
    ];
  },
};
```

**The trailing slash is the whole problem, and it is not obvious.**

`base: './'` means the built `index.html` asks for `./assets/index-abc.js`.
A browser resolves that against the directory of the current URL. At
`victorvuleau.com/vixmix/` the directory is `/vixmix/` and the request goes to
`/vixmix/assets/index-abc.js`, which the `:path*` rule forwards. At
`victorvuleau.com/vixmix` — no slash — the directory is `/`, so the browser
asks the portfolio for `/assets/index-abc.js` and gets its 404 page. The HTML
arrives fine either way, which is what makes this confusing to debug: the page
is blank, not missing.

So the bare `/vixmix` has to redirect to `/vixmix/` rather than being rewritten
directly. Next's default `trailingSlash: false` does the opposite — it strips
the slash, which would bounce `/vixmix/` straight back and undo the redirect.
`skipTrailingSlashRedirect` turns that normalisation off so the redirect can
stand. It is site-wide: afterwards `/about` and `/about/` both return 200
instead of one redirecting to the other, which matters only for canonical URLs.

`permanent: false` on purpose. A 308 is cached hard by browsers and is
unpleasant to walk back while the deployment is still settling.

**The alternative**, if that site-wide flag is unwelcome: set Vite's `base` to
`'/vixmix/'` instead of `'./'`. Asset URLs become absolute and the slash stops
mattering, so the portfolio needs only the one `:path*` rewrite. The cost is
that the artifact is then pinned to that path — the project's own
`*.vercel.app` origin no longer renders, which makes the standalone deploy
harder to debug. `scripts/check-dist.test.ts` would need its no-absolute-paths
assertion changed to match.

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

  **Resolved 2026-11-26.** The history was rewritten, not just the index.
  Auditing first turned up more than fonts: `LeP_History.mp3` (9.4 MB), a
  third-party illustration (`nicotine_by_senzune-dcpwehb.png`, 9.6 MB), a
  `fisherman.jpg` of unknown provenance, and SoundCloud branding. All are
  gone from every commit; `git fsck` is clean and `.git` went from 21 MB to
  400 KB. A verified backup — an all-refs bundle plus a tar including the
  gitignored originals — is at `../vixmix-prepurge-backup-20261126/`.

  Every commit hash changed, which was harmless with no remote and a single
  author. It stops being harmless the moment this is pushed, so the rewrite
  had to happen first.

## Verifying a deploy

Serve the build under a path prefix before trusting it — serving from root
will not catch a regression:

```bash
npm run build && mkdir -p /tmp/vx/vixmix && cp -R dist/. /tmp/vx/vixmix/ && (cd /tmp/vx && python3 -m http.server 5399)
```

Then open `http://127.0.0.1:5399/vixmix/` and confirm the wheel renders and
audio plays.

For the 404s, do not rely on the network panel. This checks every emitted file
both ways — reachable under the prefix, and actually referenced by a bundle,
so an orphan shows up too:

```bash
B=http://127.0.0.1:5399/vixmix/; BUN=$(cat /tmp/vx/vixmix/assets/*.js /tmp/vx/vixmix/assets/*.css)
(cd /tmp/vx/vixmix && find . -type f | sed 's|^\./||') | while read -r f; do
  printf '%-46s %s %s\n' "$f" "$(curl -s -o /dev/null -w '%{http_code}' "$B$f")" \
    "$(printf '%s' "$BUN" | grep -qF "$(basename "$f")" && echo referenced || echo ORPHAN)"
done
```

Last run (2026-12-01): 8 files, all 200, no orphans, no absolute `/assets`
reference anywhere in the output.

## Curation

Playlists are read by ID at load time, so adding a song on Audius or a video
on YouTube appears on the next page load — no commit, no redeploy.

The one thing that *does* need a commit is wiring up a new Audius playlist for
the first time. All six moods are curated as of 2026-12-01; an empty
`audiusPlaylistId` renders as "This mood is not curated yet."

The playlist ID is not the slug in its audius.co URL — the v1 API uses a
hashid like `bVQg5zK`. `node scripts/audius-playlists.mjs <handle>` lists them
paste-ready. It also reports how many tracks are actually PLAYABLE, which
matters twice over: a **private** playlist is invisible to the
unauthenticated API, and a **stream-gated** track needs request signing only
the official SDK does. Either shows up as "No tracks in this mood yet", which
reads like a bug and is not one.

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
