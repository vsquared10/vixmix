# vixmix

Curated mood playlists driving a real-FFT radial visualizer over a
mood-matched YouTube video wallpaper. Six moods; each pairs an Audius
playlist (audio) with a YouTube playlist (muted, blurred wallpaper).
The curation AND the presentation are the product.

Portfolio piece, served at victorvuleau.com/vixmix.

Originally a 2017 vanilla-JS/jQuery app on the SoundCloud API. That API
died (401 on every key), so it was rebuilt in 2026 on Audius. The 2017
visual design is kept deliberately; the implementation is not.

## Stack

Vite + React 19 + TypeScript. three.js via @react-three/fiber for the
visualizer, Meyda for spectral features. Vitest + Testing Library.
No router, no state library, no CSS framework.

- `npm run dev` — dev server
- `npm run verify` — build + full suite (what to run before claiming done)
- `npm run format` — prettier, pinned exactly; see Formatting below

## Read first

- `docs/design/2026-11-25-audius-rebuild.md` — the approved design. §6 is
  the short version.
- `docs/decisions/2026-11-26-implementation-decisions.md` — every call made
  during implementation that the design did not settle, and why. **Read this
  before the design doc if the code appears to contradict the design.**
- `docs/research/2026-11-25-streaming-api-constraints.md` — why Audius and
  not Spotify/SoundCloud. Re-verify before relying on it; platform terms move.
- `DEPLOY.md` — the Vercel path.

## Non-goals

- **No redesign of the wheel.** The 400px circle, six 20-degree wedges and
  hand-tuned label percentages are the 2017 geometry, kept verbatim. The 2019
  `responsive` branch tried re-deriving them and gave up with the alternates
  commented out in place. Scale the assembly; never reflow it.
- **Curation is data, not code.** Playlist IDs are read by ID at load time so
  adding a song needs no commit and no redeploy. Do not hard-code track lists
  or invent playlist contents.

  An Audius playlist must be **public**. A private one is invisible to the
  unauthenticated v1 API, so the app sees an empty playlist and says "No tracks
  in this mood yet" — indistinguishable from a genuinely empty one.
  `node scripts/audius-playlists.mjs <handle>` lists the IDs, and reports
  playable counts so a gated or private track does not look like a bug.
- No framework churn. Nothing here needs a router or a state library.
- No new runtime dependency without a reason written down in the decisions doc.

## Hard constraints

- **Relative asset paths only.** `base: './'` in vite.config.ts — the site is
  served under a path prefix, so an absolute `/assets/...` 404s.
- **`publicDir: false` stays false.** Vite's default copies `public/` into
  `dist/` verbatim. `public/` here is a local reference folder, and the default
  shipped `keys.json` and 23 retail `.otf` fonts into every build.
- **`public/static/03/` must never be deleted.** Gitignored, 4.6MB, and the
  only copy of the design assets and the original mock-up.
- **Every bundled asset has a line in `ATTRIBUTION.md`.** Nothing enters the
  repository without one. `LICENSE` says which files the MIT licence covers —
  the fonts (OFL 1.1), the placeholder photograph (Unsplash) and the 2017
  design artwork (reserved) are all outside it.
- **The OFL text must travel with the fonts.** `src/assets/fonts/OFL.txt` is
  the only thing stating their terms: subsetting to woff2 stripped the licence
  records the originals carried internally. Deleting it puts the project out
  of compliance.
- **Never track or ship `*.otf` / `*.ttf`.** Dharma Gothic C (Flat-It) and
  Flama Condensed (Feliciano Type) are commercial desktop licences with no
  redistribution right. They are replaced on the web by Big Shoulders Display
  and Barlow Condensed, bundled as woff2. The licensed originals stay on disk
  for reference only; the git history was purged of them.
- No server-side logic, no API routes, no proxying. Audius and the YouTube
  iframe API are the only network dependencies.
- `<audio>` needs `crossorigin="anonymous"`. Without it the analyser silently
  returns zeros and the visualizer flatlines with no error anywhere.
- **The `<audio>` element must stay in the document.** Safari will not route a
  detached media element through `createMediaElementSource`: the node is
  created, `play()` resolves, `currentTime` advances and the UI reports
  playing, while nothing reaches the speakers. It is appended hidden in
  `createAudioGraph` and removed in `dispose`. Both halves have tests.

## Styling

All CSS is `src/styles.css`, imported by `src/main.tsx`. It is the only
stylesheet the app loads. Tunable values live in the `:root` block at the top —
change those, not the rules below them.

`--wheel-scale` is set from JS by `useWheelScale`, not in CSS: the obvious
`calc((100vw - 32px) / 400)` yields a LENGTH, and `scale()` requires a number,
so the declaration is dropped silently.

## Testing

TDD. Write the failing test, watch it fail, then implement. jsdom applies no
CSS and provides no WebGL, so layout and shader output cannot be asserted here
— `src/ui/stylesheet.contract.test.ts` asserts the stylesheet's TEXT, and
anything visual has to be confirmed in a real browser. A colour-space defect
reached HEAD precisely because the suite cannot execute GLSL.

Prefer extracting a pure function and testing that over mocking the DOM.

## Formatting

Prettier, pinned to an exact version (not caretted) with `singleQuote` and
`printWidth: 100`. A format-on-save editor without this config rewrites the
quote style of every file it touches and buries real changes.
