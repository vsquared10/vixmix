# vixmix Audius Rebuild — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Rebuild vixmix as a working static site where six curated Audius mood playlists drive a real-FFT radial visualizer over a mood-matched YouTube video wallpaper.

**Architecture:** A single `AudioContext` graph is the spine: an Audius MP3 enters a CORS-enabled `<audio>` element, through `createMediaElementSource` into one `AnalyserNode` plus a Meyda analyzer. Every visual consumes that one analyser. The YouTube IFrame player runs independently behind a transparent WebGL canvas composited with `mix-blend-mode`, and never exchanges audio or pixels with the page.

**Tech Stack:** Vite · React 19 · TypeScript · Vitest · Three.js r187 · @react-three/fiber v9 · Meyda v5.6

**Spec:** [../design/2026-11-25-audius-rebuild.md](../design/2026-11-25-audius-rebuild.md)
**Evidence:** [../research/2026-11-25-streaming-api-constraints.md](../research/2026-11-25-streaming-api-constraints.md)

## Global Constraints

- **No server, no API route, no API key.** Static build only (spec §3, §7.8).
- **Zero recurring cost.** No dependency on a paid subscription (spec Goal 6).
- Vite `base: './'` — assets must resolve relative to the page under any path prefix (spec §7.8).
- `<audio crossorigin="anonymous">` is mandatory. Without it `createMediaElementSource` yields an analyser of zeros and the visualizer is silently dead (spec §5.4).
- Six moods, fixed. Exact colors (spec §7.3): happy `rgb(69,207,130)`, rage `rgb(255,157,157)`, energetic `rgb(255,188,118)`, chill `rgb(112,181,204)`, sexy `rgb(159,143,207)`, bummed `rgb(67,102,122)`.
- YouTube playlist IDs reused verbatim from 2017 (spec §7.4). Default: `PLGidR7UtSQlI1CX_Ld2-YzusQ2ZEg1MlH`.
- Audius requests carry `app_name=vixmix`.
- Fonts: Big Shoulders Display (display) + Barlow Condensed (UI), self-hosted `woff2`. Never ship the `.otf` files (spec §7.3).
- The 2017 design ships unchanged apart from typography. No redesign (spec §3).
- `shuffle` and `getPlaylist()` must be gated on player events, never on timers (spec §5.6, §7.6).

### Deviation from spec §7.8 — approved 2026-11-26

The spec names `@audius/sdk` v17. **This plan uses plain `fetch` against the Audius REST endpoints instead.** Approved by Victor after review of the trade-off; rationale recorded in research §5 under "Why not the official SDK, concretely". In short: the SDK's 34 runtime dependencies exist to sign on-chain writes, which this build never does; Audius has consolidated to a single gateway host, so there is no node pool for the SDK to select or fail over between; and the SDK pins `axios@0.19.2`, which carries high-severity advisories.

Verified endpoints (re-verified unauthenticated 2026-11-26):

```
GET https://api.audius.co                                  → host list (now 1 entry)
GET {host}/v1/playlists/{id}/tracks?app_name=vixmix        → tracks
GET {host}/v1/tracks/{id}/stream?app_name=vixmix           → 302→(307)→audio/mpeg, CORS * on every hop
```

**Watch item for Task 2.** Audius SDK docs advertise an `apiKey` and plans (free: 10 req/s, 500k/month). The open REST reads above need neither and return no rate-limit headers. If that changes, it lands on `trackStreamUrl` and the `AudioSource` seam only. Task 2 must therefore surface a non-200 from Audius as a visible, typed failure rather than an empty playlist — see its tests.

## Review Focus

Failure modes the spec implies that no task's happy path exercises, most likely first. Each has a test assigned to the task owning the code.

1. **Placeholder or empty Audius playlist ID.** The spec ships placeholders by design (§7.4), so this is the guaranteed first run. Expected: the mood is visibly unavailable, the app does not crash, other moods still work. → Task 2, Task 8.
2. **YouTube IFrame API blocked.** Ad blockers routinely block `youtube.com/iframe_api`. Expected: wallpaper absent, audio and visualizer fully functional. → Task 5.
3. **`AudioContext` suspended.** iOS Safari and Chrome's autoplay policy start it suspended; the 2017 code never resumed it. Expected: the play button resumes the context rather than appearing dead. → Task 3, Task 4.
4. **Stream request fails mid-session.** A 404 or dropped connection on one track. Expected: transport stays responsive and advances rather than locking. → Task 4.
5. **`duration` is NaN before metadata loads.** The 2017 code handled this with a literal `-0:00`. Expected: no `NaN:NaN` ever reaches the DOM. → Task 4.

---

## File Structure

| Path | Responsibility |
|---|---|
| `index.html`, `vite.config.ts`, `tsconfig.json` | Build config; `base: './'` |
| `src/assets/` | 12 rescued UI PNGs + 2 `woff2` fonts |
| `src/assets/manifest.ts` | Typed map of every asset path — the integrity test's source of truth |
| `src/config/moods.ts` | The six `Mood` entries. The entire curation surface. |
| `src/lib/time.ts` | `formatClock` / `formatRemaining` |
| `src/lib/choice.ts` | `pickNext` — non-repeating random selection |
| `src/audius/client.ts` | `fetchPlaylistTracks`, `streamUrl`, host resolution |
| `src/audius/types.ts` | `Track` |
| `src/audio/graph.ts` | `createAudioGraph` — context, element, analyser, Meyda |
| `src/audio/useAudioEngine.ts` | Playback state machine: play/pause/skip/back/ended/error |
| `src/youtube/iframeApi.ts` | API script loader, resolves or rejects |
| `src/youtube/useYouTubePlayer.ts` | Player lifecycle, event-gated shuffle, random start |
| `src/viz/fftTexture.ts` | `Uint8Array` → `DataTexture` |
| `src/viz/Ring.tsx`, `ring.frag`, `ring.vert` | The radial equalizer shader |
| `src/ui/MoodWheel.tsx` | Six mood tabs |
| `src/ui/Transport.tsx` | Play/pause, skip, rewind, NEXT VIDEO, heart |
| `src/ui/ProgressArc.tsx` | Circular progress + time readouts |
| `src/ui/TrackMeta.tsx` | Marquee title, artist/track links, album art |
| `src/App.tsx` | Composition, mood switching, blend-mode layering |

---

### Task 1: Scaffold, asset rescue, and the integrity test

The spec makes this first for a reason (§7.7): twelve of the fourteen `main.css` asset references point into the gitignored `03/`, so nothing renders for anyone but Victor today. The test added here is the one that would have caught that.

**Files:**
- Create: `package.json`, `vite.config.ts`, `tsconfig.json`, `index.html`, `src/main.tsx`, `src/App.tsx`
- Create: `src/assets/manifest.ts`
- Copy in: 12 PNGs from `public/static/03/3x/` → `src/assets/ui/`
- Add: `big-shoulders-display.woff2`, `barlow-condensed.woff2` → `src/assets/fonts/`
- Delete: `public/`, `static/`, all 23 `.otf` files, `public/static/keys.json`
- Test: `src/assets/manifest.test.ts`

**Interfaces:**
- Consumes: nothing.
- Produces: `UI_ASSETS: Record<UiAssetName, string>` and `FONT_ASSETS: Record<string, string>` from `src/assets/manifest.ts`. `UiAssetName` is a union of the twelve names: `outerOval`, `innerOval`, `tabHappy`, `tabRage`, `tabEnergetic`, `tabChill`, `tabSexy`, `tabBummed`, `play`, `pause`, `next`, `previous`, `like`, `liked`.

- [ ] **Step 1: Scaffold**

`npm create vite@latest . -- --template react-ts`, then add `vitest`. Set `base: './'` in `vite.config.ts`.

- [ ] **Step 2: Rescue the assets**

Copy the twelve PNGs out of the gitignored `03/3x/` into `src/assets/ui/` with the manifest's names. Download the two Google Fonts families as `woff2` into `src/assets/fonts/`. Do **not** copy `02_Radd.io - Playing.jpg`, `Mock-Ups/`, or any `.otf`.

- [ ] **Step 3: Write the failing integrity test**

```ts
import { UI_ASSETS, FONT_ASSETS } from './manifest';
import { existsSync } from 'node:fs';

test('every manifest asset exists on disk', () => {
  for (const [name, path] of Object.entries({ ...UI_ASSETS, ...FONT_ASSETS })) {
    expect(existsSync(resolveFromSrc(path)), `${name} → ${path}`).toBe(true);
  }
});

test('manifest covers all twelve UI assets', () => {
  expect(Object.keys(UI_ASSETS)).toHaveLength(12);
});

test('no .otf is shipped', () => {
  expect(glob('src/**/*.otf')).toHaveLength(0);
});
```

- [ ] **Step 4: Run to verify it fails**

Run: `npx vitest run src/assets/manifest.test.ts`
Expected: FAIL — `manifest.ts` does not exist.

- [ ] **Step 5: Write `src/assets/manifest.ts`**

Export the two records using Vite's `new URL('./ui/x.png', import.meta.url).href` form so paths survive the `base: './'` build.

- [ ] **Step 6: Run to verify it passes**

Run: `npx vitest run` — Expected: PASS. Then `npm run dev` and confirm the page serves.

- [ ] **Step 7: Commit**

```bash
git add -A && git commit -m "feat: scaffold Vite+React+TS, rescue UI assets from gitignored tree"
```

---

### Task 2: Audius client

**Files:**
- Create: `src/audius/types.ts`, `src/audius/client.ts`
- Test: `src/audius/client.test.ts`

**Interfaces:**
- Consumes: nothing.
- Produces:
  ```ts
  type Track = {
    id: string; title: string; artist: string;
    artworkUrl: string | null; permalink: string; durationSec: number;
  };
  function fetchPlaylistTracks(playlistId: string): Promise<Track[]>;
  function trackStreamUrl(trackId: string): Promise<string>;
  ```
  Host resolution is internal and cached for the session, so no caller ever threads a host through.
  `fetchPlaylistTracks` resolves to `[]` for an unknown, empty, or placeholder playlist ID — it never throws for those. It throws only on network failure.

- [ ] **Step 1: Write the failing tests**

```ts
test('maps an Audius track payload to Track', …)            // artwork picks 1000x1000
test('artworkUrl is null when artwork is absent', …)
test('returns [] for a playlist id that 404s', …)           // Review Focus 1
test('returns [] for a playlist with no tracks', …)         // Review Focus 1
test('throws on network failure', …)
test('host resolution falls back to api.audius.co when the list is unreachable', …)
test('host resolution happens once across repeated calls', …)
test('trackStreamUrl includes app_name=vixmix', …)

// metering watch item — a 429 or 401 must not look like an empty playlist
test('a 429 from the playlist endpoint throws rather than resolving []', …)
test('a 401 from the playlist endpoint throws rather than resolving []', …)
```

The `[]`-on-404 behaviour above is deliberate (a placeholder or deleted playlist
is not an error) but it must not swallow throttling or auth failures, which would
otherwise present as a silently empty mood.

Mock `fetch`. Use a fixture captured from the live API.

- [ ] **Step 2: Run to verify they fail**

Run: `npx vitest run src/audius/client.test.ts` — Expected: FAIL, module not found.

- [ ] **Step 3: Implement `src/audius/client.ts`**

Endpoints are in the Deviation note above. Cache the resolved host for the session.

- [ ] **Step 4: Run to verify they pass** — Expected: PASS.

- [ ] **Step 5: Add a live integration test, skipped by default**

```ts
test.skipIf(!process.env.VIXMIX_LIVE)('live: stream URL returns audio/mpeg with ACAO', …)
```

Guards the one assumption the whole architecture rests on (spec §5.4) without making CI depend on a third party.

- [ ] **Step 6: Commit**

```bash
git add src/audius && git commit -m "feat: Audius REST client with graceful empty-playlist handling"
```

---

### Task 3: Audio graph

**Files:**
- Create: `src/audio/graph.ts`
- Test: `src/audio/graph.test.ts`

**Interfaces:**
- Consumes: `trackStreamUrl` (Task 2).
- Produces:
  ```ts
  type AudioGraph = {
    element: HTMLAudioElement;
    context: AudioContext;
    bins: Uint8Array;            // reused buffer, filled by sample()
    sample(): void;              // getByteFrequencyData into bins
    features(): SpectralFeatures | null;
    resume(): Promise<void>;
    dispose(): void;
  };
  type SpectralFeatures = { centroid: number; flux: number; loudness: number };
  function createAudioGraph(fftSize?: number): AudioGraph;

  // spec §7.2 — the seam. One implementation ships; the point is that a second
  // one is an addition rather than a rewrite.
  type AudioSource = { resolve(trackId: string): Promise<string> };
  const audiusSource: AudioSource;
  ```

- [ ] **Step 1: Write the failing tests**

```ts
test('the audio element has crossorigin="anonymous"', …)     // Global Constraint
test('connects element source → analyser → destination', …)
test('sample() fills bins to analyser.frequencyBinCount', …)
test('resume() resumes a suspended context', …)              // Review Focus 3
test('features() returns null before the first Meyda callback', …)
test('dispose() closes the context and disconnects nodes', …)

// the seam — spec §7.2
test('audiusSource.resolve delegates to trackStreamUrl', …)
test('the graph accepts any AudioSource, not Audius specifically', …)
```

Stub `AudioContext` with a fake exposing `createMediaElementSource`, `createAnalyser`, `state`, `resume`, `close`.

- [ ] **Step 2: Run to verify they fail** — Expected: FAIL.

- [ ] **Step 3: Implement `createAudioGraph`**

Default `fftSize` 1024 (the 2017 ring drew 400 bars; `frequencyBinCount` of 512 covers it). Meyda via `createMeydaAnalyzer` with `featureExtractors: ['spectralCentroid','spectralFlux','loudness']`, writing into a module-local latest-features slot.

- [ ] **Step 4: Run to verify they pass** — Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/audio && git commit -m "feat: single-analyser audio graph with Meyda features"
```

---

### Task 4: Playback engine

**Files:**
- Create: `src/lib/time.ts`, `src/lib/choice.ts`, `src/audio/useAudioEngine.ts`
- Test: `src/lib/time.test.ts`, `src/lib/choice.test.ts`, `src/audio/useAudioEngine.test.ts`

**Interfaces:**
- Consumes: `Track`, `streamUrl` (Task 2); `AudioGraph` (Task 3).
- Produces:
  ```ts
  function formatClock(seconds: number): string;        // "0:07", "1:42"
  function formatRemaining(remaining: number): string;  // "-0:07"
  function pickNext<T>(items: T[], currentIndex: number | null, rng?: () => number): number;
  function useAudioEngine(graph: AudioGraph, tracks: Track[]): {
    track: Track | null; isPlaying: boolean; progress: number; duration: number;
    error: string | null;
    toggle(): void; skip(): void; back(): void;
  };
  ```

- [ ] **Step 1: Write the failing tests**

```ts
// time.ts — Review Focus 5
test('formatRemaining(NaN) === "-0:00"', …)
test('formatClock(NaN) === "0:00"', …)
test('formatClock(7) === "0:07"', …)           // zero-pads
test('formatClock(102) === "1:42"', …)

// choice.ts — fixes the 2017 immediate-repeat bug
test('pickNext never returns currentIndex for length > 1', …)
test('pickNext returns 0 for a single-item list', …)
test('pickNext returns -1 for an empty list', …)

// useAudioEngine
test('toggle() resumes a suspended context before playing', …)   // Review Focus 3
test('skip() advances to a different track', …)
test('back() returns to the previously played track', …)
test('ended advances automatically', …)
test('a stream error surfaces in error and leaves transport usable', …) // Review Focus 4
test('tracks=[] leaves track null and toggle() a no-op', …)      // Review Focus 1
```

- [ ] **Step 2: Run to verify they fail** — Expected: FAIL.

- [ ] **Step 3: Implement all three modules**

`pickNext` takes an injectable `rng` so the tests are deterministic. `useAudioEngine` keeps a `history` stack for `back()`, and binds `timeupdate`, `ended`, and `error` on the element.

- [ ] **Step 4: Run to verify they pass** — Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/lib src/audio && git commit -m "feat: playback engine, non-repeating selection, NaN-safe clocks"
```

---

### Task 5: YouTube player

**Files:**
- Create: `src/youtube/iframeApi.ts`, `src/youtube/useYouTubePlayer.ts`
- Test: `src/youtube/useYouTubePlayer.test.ts`

**Interfaces:**
- Consumes: nothing.
- Produces:
  ```ts
  function loadIframeApi(timeoutMs?: number): Promise<typeof YT>;
  function useYouTubePlayer(containerId: string): {
    available: boolean;
    loadPlaylist(playlistId: string): void;
    nextVideo(): void;
  };
  ```
  `available` is `false` when the API never loads; every method is then a safe no-op.

- [ ] **Step 1: Write the failing tests**

```ts
test('player is created muted with controls disabled', …)
test('setShuffle fires only after the ready event, never on a timer', …)  // spec §5.6
test('setShuffle is re-applied after every loadPlaylist', …)              // docs: shuffle does not persist
test('start index is derived from getPlaylist().length after load', …)    // spec §7.6
test('getPlaylist() returning empty does not throw', …)
test('ENDED plays another video from the playlist', …)
test('available === false when the API script fails to load', …)          // Review Focus 2
test('loadPlaylist is a no-op when unavailable', …)                       // Review Focus 2
```

Inject a fake `YT` global recording calls in order, so "shuffle after ready" is asserted on ordering rather than timing.

- [ ] **Step 2: Run to verify they fail** — Expected: FAIL.

- [ ] **Step 3: Implement both modules**

`loadIframeApi` rejects on `onerror` or after `timeoutMs` (default 5000) — that rejection is what makes Review Focus 2 pass. `playerVars`: `listType:'playlist'`, `controls:0`, `disablekb:1`, `fs:0`, `iv_load_policy:3`, `rel:0`. Never reach for the minified internal `player.l`; use `getPlaylist()`.

- [ ] **Step 4: Run to verify they pass** — Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/youtube && git commit -m "feat: YouTube wallpaper with event-gated shuffle, degrades when blocked"
```

---

### Task 6: Ring visualizer

**Files:**
- Create: `src/viz/types.ts`, `src/viz/fftTexture.ts`, `src/viz/Ring.tsx`, `src/viz/RingFallback.tsx`, `src/viz/ring.vert`, `src/viz/ring.frag`
- Test: `src/viz/fftTexture.test.ts`, `src/viz/Ring.test.tsx`

**Interfaces:**
- Consumes: `AudioGraph` (Task 3).
- Produces:
  ```ts
  type VisualizerProps = { graph: AudioGraph; color: string };
  type Visualizer = React.ComponentType<VisualizerProps>;   // spec §9
  const Ring: Visualizer;
  const RingFallback: Visualizer;
  function createFftTexture(bins: Uint8Array): DataTexture;
  function updateFftTexture(tex: DataTexture, bins: Uint8Array): void;
  ```
  `Ring` is the only renderer that ships, but it ships *as* a `Visualizer` so a
  second one is a sibling rather than a rewrite (spec §9). The type lives in
  `src/viz/types.ts`; no registry, no switcher, no settings UI in this plan.

- [ ] **Step 1: Write the failing tests**

```ts
test('createFftTexture dimensions match bins.length', …)
test('updateFftTexture copies bin values and sets needsUpdate', …)
test('Ring mounts and renders a canvas', …)
test('Ring renders with an all-zero analyser without throwing', …)  // silent/paused audio

// spec §8 fallbacks
test('prefers-reduced-motion renders a static ring and starts no animation loop', …)
test('absent WebGL context renders RingFallback, not an empty area', …)

// spec §9 — the contract, not the toggle
test('Ring and RingFallback are both assignable to Visualizer', …)
```

- [ ] **Step 2: Run to verify they fail** — Expected: FAIL.

- [ ] **Step 3: Implement the texture helpers and the component**

`RedFormat`/`UnsignedByteType` single-channel texture, `NearestFilter`. The fragment shader converts fragment position to polar coordinates, samples the FFT texture by angle, and emits a bar of length proportional to the bin — the 2017 geometry was radius 198, 400 bars, bar height `bin * 0.7`, `globalAlpha` 0.8. Drive brightness from `features().centroid` and motion from `flux`.

- [ ] **Step 4: Run to verify they pass** — Expected: PASS.

- [ ] **Step 5: Visual verification**

Run the dev server against a real Audius track. Confirm the ring reacts to audio, matches the 2017 radius and bar density, and that silence collapses it to a plain circle rather than noise.

- [ ] **Step 6: Commit**

```bash
git add src/viz && git commit -m "feat: GLSL radial equalizer driven by FFT data texture"
```

---

### Task 7: UI components

**Files:**
- Create: `src/config/moods.ts`, `src/ui/MoodWheel.tsx`, `src/ui/Transport.tsx`, `src/ui/ProgressArc.tsx`, `src/ui/TrackMeta.tsx`, `src/ui/Footer.tsx`
- Test: one test file per component, plus `src/config/moods.test.ts`

**Interfaces:**
- Consumes: `UI_ASSETS` (Task 1); `formatClock`, `formatRemaining` (Task 4); `Track` (Task 2).
- Produces:
  ```ts
  type MoodName = 'happy'|'rage'|'energetic'|'chill'|'sexy'|'bummed';
  type Mood = { audiusPlaylistId: string; youtubePlaylistId: string; color: string };
  const MOODS: Record<MoodName, Mood>;
  const DEFAULT_YOUTUBE_PLAYLIST: string;
  ```
  Components: `<MoodWheel active onSelect />`, `<Transport isPlaying onToggle onSkip onBack onNextVideo />`, `<ProgressArc progress duration />`, `<TrackMeta track />`.

- [ ] **Step 1: Write the failing tests**

```ts
// moods.ts
test('exactly six moods', …)
test('each colour matches the spec value exactly', …)          // Global Constraints
test('each youtubePlaylistId is a 2017 ID', …)

// ProgressArc
test('rotation is 0deg at progress 0 and 180deg at completion', …)  // 2017: ratio*180
test('shows -0:00 while duration is NaN', …)                    // Review Focus 5

// MoodWheel
test('renders six tabs using the rescued tab assets', …)
test('onSelect fires with the mood name', …)

// Transport
test('space and enter toggle playback', …)
test('arrow keys skip and rewind', …)
test('the heart toggles appearance and nothing else', …)        // spec §7.5, decorative

// TrackMeta
test('falls back to the placeholder when artworkUrl is null', …)
test('title and artist link to the Audius permalink', …)

// Footer — spec §1, the credit is kept
test('credits both original creators and marks the rebuild', …)

// mobile — spec §7.10
test('below 420px the wheel scales rather than overflowing the viewport', …)
test('the scaled wheel never exceeds viewport width at 320px', …)
test('track meta and footer stack below the wheel under 420px', …)
test('transport hit areas stay >=44px once the wheel is scaled down', …)
test('without (hover: hover) the transport controls are always visible', …)
```

- [ ] **Step 2: Run to verify they fail** — Expected: FAIL.

- [ ] **Step 3: Implement the components and `moods.ts`**

`MOODS` ships `audiusPlaylistId: ''` placeholders — curation lands separately (spec §7.4). Port the 2017 CSS geometry: 400px wheel, six segments, `border-radius: 200px`, album art at 33%.

**The transport's hover fade-in is kept but gated.** Wrap it in
`@media (hover: hover)`. On touch the controls are permanently visible — the 2017
code faded them out on `mouseleave`, which on a phone can hide them with no way
to bring them back (spec §7.5).

**Mobile, per spec §7.10.** Lay the wheel out once at its native 400px and scale
the assembly with a single `transform: scale()`; do not reflow its internals.
What stacks below is only what sits outside the wheel — track meta, footer,
"NEXT VIDEO". Give the transport a minimum hit area independent of its painted
size, since a 4%-wide control on a 320px-scaled wheel paints at ~13px.

`Footer.tsx` keeps the original credit per spec §1 and adds the rebuild attribution; the 2017 markup also had two `href`s pointing at the same URL, one of which was wrong. Fix both to their correct destinations.

- [ ] **Step 4: Run to verify they pass** — Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/ui src/config && git commit -m "feat: mood wheel, transport, progress arc, track meta"
```

---

### Task 8: Composition and mood switching

**Files:**
- Modify: `src/App.tsx`
- Test: `src/App.test.tsx`

**Interfaces:**
- Consumes: everything above.
- Produces: the mounted application.

- [ ] **Step 1: Write the failing tests**

```ts
test('selecting a mood loads that mood\'s Audius and YouTube playlists', …)
test('selecting a mood sets the ring colour to that mood\'s value', …)
test('a mood with an empty Audius playlist shows unavailable and does not crash', …) // Review Focus 1
test('other moods still work after one fails', …)                                   // Review Focus 1
test('the WebGL canvas carries a mix-blend-mode and the iframe sits beneath', …)
test('audio and ring still mount when the YouTube API is unavailable', …)           // Review Focus 2
```

- [ ] **Step 2: Run to verify they fail** — Expected: FAIL.

- [ ] **Step 3: Implement `App.tsx`**

Layer order per spec §7.1: iframe, then transparent `<Canvas>` with `mix-blend-mode`, then DOM controls. Mood selection pauses audio, loads both playlists, and sets the palette. Audio and video advance independently (spec §7.5).

- [ ] **Step 4: Run to verify they pass** — Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/App.tsx && git commit -m "feat: compose player, wallpaper and visualizer with mood switching"
```

---

### Task 9: Build, deployability, and deploy notes

**Files:**
- Modify: `vite.config.ts`
- Create: `scripts/check-dist.test.ts`, `DEPLOY.md`
- Test: `scripts/check-dist.test.ts`

- [ ] **Step 1: Write the failing deployability test**

The constraint that broke the original was asset paths, so pin it:

```ts
test('no built asset reference starts with "/"', …)   // would break under /vixmix/
test('dist/index.html exists and references hashed bundles', …)
test('no .otf in dist', …)
test('no keys.json in dist', …)
```

Run against `dist/` after a build.

- [ ] **Step 2: Run to verify it fails** — Expected: FAIL, no `dist/`.

- [ ] **Step 3: Build and make it pass**

`npm run build`. Confirm `base: './'` yields relative references.

- [ ] **Step 4: Verify the built site serves under a path prefix**

Serve `dist/` under `/vixmix/` locally and confirm it loads with no 404s — this is the real deployment shape, and serving from root would not catch a regression.

- [ ] **Step 5: Write `DEPLOY.md`**

Record the spec §7.8 delivery: vixmix as its own Vercel project; the portfolio adds `rewrites()` mapping `/vixmix/:path*` to it, plus a `/vixmix` → `/vixmix/` redirect. Note that the portfolio must never import or build this project (spec §7.9).

- [ ] **Step 6: Commit**

```bash
git add vite.config.ts scripts DEPLOY.md && git commit -m "feat: relative-path build with deployability tests and deploy notes"
```

---

## Not in this plan

Per spec §9: the `CLAUDE.md` rewrite, visual refinement of the 2017 design, switchable visualizations with user controls (the Winamp nod), and a SoundCloud shelf. Curation of the six Audius playlists is Victor's, runs in parallel, and lands as values in `src/config/moods.ts` with no code change.
