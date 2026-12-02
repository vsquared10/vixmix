# vixmix

Six moods. Each one pairs a curated Audius playlist with a mood-matched
YouTube playlist, played under a radial equalizer driven by a real FFT of the
audio. Pick a mood on the wheel; the music and the wallpaper shuffle
independently.

**[victorvuleau.com/vixmix](https://victorvuleau.com/vixmix)**

## What this is

I built the first version in 2017, early in learning to write software. It was
vanilla JS and jQuery against the SoundCloud API, and the curation mattered to
me as much as the code did.

Then SoundCloud closed public API registration and the key started returning
401. The site had been dead for years by the time I came back to it.

This is the rebuild. The 2017 *design* is kept deliberately — the 400px wheel,
the six twenty-degree wedges, the hand-tuned label offsets are the original
values, down to `-130.6deg`. The implementation is not: audio comes from
Audius, the visualizer is a GLSL shader rather than 400 canvas strokes per
frame, and there are tests now.

What I'd do differently is itself part of the piece. The decisions are written
down rather than smoothed over.

## Stack

Vite, React 19, TypeScript. three.js via @react-three/fiber for the
visualizer, Meyda for spectral features, Vitest for the tests. No router, no
state library, no CSS framework — none of it is needed at this size.

```bash
npm ci
npm run dev        # http://localhost:5173
npm run verify     # typecheck, build, then the full suite
```

No API keys, no environment variables, no accounts. Audius and the YouTube
IFrame API are the only runtime dependencies and neither needs either.

## How it works

**Audio** — an `<audio crossorigin="anonymous">` element feeds a
`MediaElementAudioSourceNode` into a single `AnalyserNode`. Every visual reads
that one analyser. The `crossorigin` attribute is load-bearing: without it the
browser hands the graph a muted, tainted stream and the analyser returns
silence, with no error anywhere to tell you why.

**The ring** — one GLSL shader, fed the FFT bins as a 1-D data texture. It
reproduces the 2017 geometry exactly, 400 bars reading 400 bins at radius 198,
rather than approximating it. Meyda's spectral centroid and flux modulate
brightness and reach; when Meyda is unavailable both terms are zero and what
you get is precisely the 2017 ring.

**Shuffle** — a shuffled permutation played to its end, then reshuffled, so
every track is heard once per pass. The reshuffle declines to open on the
track that just played, since the seam between passes is the one place a
shuffle can repeat audibly.

**Degrading** — no WebGL, or a visitor who asked for reduced motion, gets a
static ring. An ad blocker eating the YouTube API costs you the wallpaper and
nothing else. A dead track skips forward; three in a row stops rather than
racing through the playlist at network speed.

## Curation

Playlists are read by ID at load time, so adding a song on Audius or a video
on YouTube shows up on the next page load — no commit, no redeploy. That is
the point: curation must not require a code change.

Pointing a mood at a *new* Audius playlist is the one thing that does need a
commit. The ID is not the slug in the playlist's URL; the v1 API uses a hashid
like `bVQg5zK`:

```bash
node scripts/audius-playlists.mjs <your-audius-handle>
```

That prints paste-ready lines for `src/config/moods.ts`, and reports how many
tracks are actually *playable* — a private playlist is invisible to the
unauthenticated API, and a stream-gated track needs request signing only the
official SDK does. Either one otherwise surfaces as "No tracks in this mood
yet", which looks like a bug and is not.

## Docs

The reasoning survives, not just the code. The 2017 version left behind a
working app and no record of why anything was built the way it was; this is
the correction.

- [`docs/design/`](docs/design) — the rebuild design. Why Audius, and what was
  ruled out.
- [`docs/research/`](docs/research) — the evidence behind the constraints,
  with dates. Why Spotify is structurally impossible rather than merely
  inconvenient.
- [`docs/decisions/`](docs/decisions) — every call made during implementation
  that the design did not settle, including the ones that overrode it.
- [`DEPLOY.md`](DEPLOY.md) — static build, its own Vercel project, path-prefix
  rewrite from the portfolio.

## Licence

Mixed, deliberately. See [`LICENSE`](LICENSE) and
[`ATTRIBUTION.md`](ATTRIBUTION.md) for the detail.

| | |
|---|---|
| Source code | MIT |
| 2017 design artwork — transport icons, mood wordmarks | © Victor Vuleau, all rights reserved |
| Big Shoulders Display, Barlow Condensed | SIL OFL 1.1 |
| Album art placeholder | Unsplash Licence — Erik Mclean |

The engineering is offered so it can be read and reused. The visual identity
is the piece's own and is not. If you want the artwork for something, ask.

Track audio, titles and artwork belong to their artists and are served by
Audius, not redistributed here — both the title and the artist link back to
the track's Audius page.
