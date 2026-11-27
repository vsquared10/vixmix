# Implementation decisions — Audius rebuild

**Date:** 2026-11-26
**Branch:** `audius-rebuild`
**Implements:** [../design/2026-11-25-audius-rebuild.md](../design/2026-11-25-audius-rebuild.md)
**Plan:** [../plans/2026-11-25-audius-rebuild.md](../plans/2026-11-25-audius-rebuild.md)
**Evidence:** [../research/2026-11-25-streaming-api-constraints.md](../research/2026-11-25-streaming-api-constraints.md)

Every call made during implementation that the plan did not already settle,
with the reasoning and what it costs if the call is wrong. Kept because the
design doc's stated purpose was that the *reasoning* survive, not just the
code — and because several entries here supersede the design.

> **Provenance.** This was rebuilt from the commit history and the session
> record after the working ledger was destroyed by a scripting error during
> cleanup. The substance is intact; the ordering within each section is
> approximate.

**Read these two before the design doc, because they contradict it:**

- **Mobile scaling cannot be expressed in CSS** (§7.10 of the design assumes
  it can). It is computed in JavaScript. See *Task 7* and *Review: I1*.
- **One colour source of truth.** The design implied porting the 2017 CSS
  hover tints verbatim; three of them differ from the spec's rgb values by one
  unit. They now read the mood's own colour. See *Pre-flight PF5*.

---

## Pre-flight — conflicts found by scanning the plan's Interfaces blocks

**PF1 — twelve UI assets, not fourteen.** The plan said `UiAssetName` was "a
union of the twelve names" then listed fourteen, including `outerOval` and
`innerOval`. The authoritative stylesheet (`public/static/styles/main.css`,
the one `public/index.html` loads) contains 12 distinct `03/3x/` references
and no oval references at all: `#outer_oval` and `#inner_oval` are
`background-color` plus `border-radius`. The two oval PNGs were always dead
weight. *Cost if wrong: two unused files omitted; one commit to restore.*

**PF2 — `trackStreamUrl`, not `streamUrl`.** Task 2 produced one name; Task 4's
Consumes block and the File Structure table used another. *Cost: a rename.*

**PF3 — the `AudioSource` seam must be on the real path.** Task 4 consumed
Task 2's client directly, which would have left spec §7.2's seam decorative —
a second source could not actually be reached. `useAudioEngine` now takes
`source: AudioSource = audiusSource`. *Cost: one parameter with a default.*

**PF4 — port from the working tree, not HEAD.** All three stylesheet trees
were among uncommitted changes. `public/static/styles/main.css` is
authoritative, and its uncommitted diff is substantive and intentional: a
`.footer` rule, `.new_video`, per-mood hover tints, an inner-oval border, and
the album-cover PNG replaced by `placeholder.jpg`. Porting from HEAD would
have silently discarded all of it, including the footer the §1 credit needs.

**PF5 — one colour source of truth** *(superseded and tightened in Task 7)*.
The CSS hover tints are hex values that differ from the spec's rgb for three
moods by one unit on one channel (`#45D082` vs 69,207,130; `#FFBC75` vs
255,188,118; `#70B5CD` vs 112,181,204) — an rgb-to-hex rounding artifact, not
a design decision. The hover tint now reads the mood's own colour through a
`--mood-color` custom property, so the spec value drives both the shader and
the tint. *Cost: an imperceptible one-unit shift in three hover tints.*

**PF6 — delete nothing.** Spec §7.6 collapses the duplicated style trees, which
means deleting legacy files that currently hold uncommitted work. This plan
deletes nothing; the new app is purely additive. See also *Task 1*.

---

## Task 1 — scaffold and asset rescue

- **The brief's delete step was refused.** It called for removing `public/`,
  `static/`, 23 `.otf` files and `keys.json`. `git ls-files public/static/03`
  returns **zero tracked files**, so that directory is the only copy of every
  UI PNG, font and mock-up in existence — `rm -rf public/` would have been
  unrecoverable. *Cost: dead files remain until a cleanup you approve.*
- **`keys.json` left in place.** It is gitignored *and* untracked, so the dead
  SoundCloud key never entered git history and never ships.
- **Scaffold written by hand** rather than `npm create vite@latest .`: the repo
  root is non-empty, so that scaffolder prompts and offers to clear it.
- **Static imports, not `new URL(..., import.meta.url)`.** Demonstrated during
  the RED run that Vite rewrites that construct at transform time, so the
  reference is not stable across the browser build and the test runner.
- **TypeScript 5.9.3, not 7.0.2.** The plan pins no version; 7.x is the
  native-port rewrite and a portfolio build should not absorb that risk.
  *Cost: one major version behind; a one-line upgrade.*

## Task 2 — Audius client

- **A 404 resolves to `[]`; a 429 or 401 throws.** An uncurated mood is an
  expected state (spec §7.4), but rendering throttling as an empty playlist
  would be indistinguishable from "this is not curated yet" — the one way this
  function could lie to its caller.
- **Stream-gated, non-streamable and deleted tracks are filtered out.** None
  was anticipated by the plan; all three appear in the real payload. Unlocking
  a gated track needs request signing only the official SDK performs, so
  without this a curated playlist containing one would stall the transport on
  an unplayable URL.
- **`permalink` is absolute**, because Task 7 puts it in an `href` where a bare
  path would resolve against the deploy's own origin and 404.
- **Discovery failure falls back to the known host** rather than throwing.
- **The live tests live in a node-environment file.** They assert on
  `access-control-allow-origin`, which a browser deliberately hides from
  JavaScript — it is not CORS-safelisted, so jsdom returns null however the
  server answers. Node exposes the real headers. This check also closed the
  one item the research record had left unverified: Range support, confirmed
  live as `bytes 0-1023/8830380`.

## Task 3 — audio graph

- **`dispose()` returns a promise.** Closing an `AudioContext` is async; a void
  dispose cannot be awaited or observed.
- **`AudioSource` lives in its own file**, because it is a contract consumed by
  Task 4, not an internal detail of the Audius path.
- **Meyda is an enhancement, not a dependency.** It needs real Web Audio; when
  it is unavailable `features()` returns null and the ring falls back to raw
  FFT rather than the page failing.
- **Test setup shims `HTMLMediaElement.play/pause/load`,** guarded for the
  node environment. jsdom implements no playback and logs "Not implemented"
  on every call, which would have made non-pristine output normal.

## Task 4 — playback engine

- **A monotonic load token** discards a slow stream resolution for a track the
  user has already skipped past. Not in the plan; the same class of defect as
  the 2017 shuffle race, arrived at from the other direction.
- **`src` is attached without playing,** so metadata loads and the duration
  readout and progress arc are right before the first press of play.
- **`source` is held in a ref, not a dependency,** so a caller passing an
  inline object does not reload the stream every render.
- **The `error` handler ignores events fired with no `src`,** because clearing
  `src` on a mood change itself fires `error` in some browsers.

## Task 5 — YouTube player

- **The API surface is declared locally** rather than pulled from
  `@types/youtube`: seven methods do not justify a dependency, and writing
  them out documents that nothing in the API can return audio or frame data.
- **A playlist requested before the player is ready is queued.** *Found by a
  test, not in the plan.* The real API ignores pre-ready calls, and the app
  loads the opening mood on mount — almost always before the iframe is live —
  so the **first wallpaper would never have appeared**. Verified discriminating
  by re-introducing the bug and watching two tests fail.
- **The random start index is armed by `loadPlaylist` and consumed by the next
  player event.** The first implementation read `getPlaylist()` synchronously,
  which only appeared to work because the test fake populated eagerly; the real
  call returns nothing until the playlist has loaded. That is precisely the
  naive substitution spec §7.6 warns about. The fake was made faithful so it
  cannot hide this again.

## Task 6 — ring visualizer

- **The brief's `needsUpdate` assertion could never pass.** It is write-only in
  three.js: the setter bumps `version` and reading the property returns
  `undefined`. The tests assert on `version` instead.
- **Reduced motion renders the fallback,** which is already exactly a static
  ring; a second static-rendering path would be duplicate code.
- **WebGL support and reduced motion are latched once at mount.** A ring that
  stopped animating halfway through a track would be stranger than one that
  never started.
- **`HTMLCanvasElement.getContext` is stubbed to null in tests** — which is
  what a browser without WebGL returns, so the tests exercise the genuine
  fallback branch. *This is also how the colour-space defect below reached
  HEAD: no test in this suite can execute GLSL.*

## Task 7 — UI components

- **The mood tabs are real radio controls,** not the 2017 click-handling divs.
  Identical pixels; §3 forbids changing the design, not making it reachable
  without a mouse.
- **The keyboard handler ignores interactive targets,** or every shortcut fired
  twice when a control had focus.
- **The hit area is `calc(44px / var(--wheel-scale))`,** not a flat 44px: the
  controls sit inside a scaled parent, so a flat value would itself be scaled
  down and still fall short on a phone.
- **The stylesheet contract tests assert on CSS *text*.** jsdom applies no CSS,
  so computed-style assertions would pass against an empty rule. They can
  guarantee only that the required declarations are present. *Verified
  discriminating against the previous stylesheet: 9 of 11 failed.*
- **Honest note:** the stylesheet and its test were written in the same step,
  so the test did not fail first. Corrected retroactively by running it
  against the previous stylesheet rather than leaving it unmentioned.

## Task 8 — composition

- **Four load states, not two.** `uncurated`, `empty`, `error`, plus
  `ready`/`loading`. Collapsing them would let a 429 render as "not curated".
- **The graph is not disposed on unmount.** `useMemo` plus a disposing cleanup
  breaks under React StrictMode, which would close the context and then reuse
  it.
- **`resolve.mainFields` prefers `module`.** `@react-three/fiber`'s `main` is
  CJS and pulled three through its deprecated shim, printing a warning on
  every test run.

## Task 9 — build and deployability

- **`publicDir: false`.** Vite's default is `public/`, which here is the entire
  legacy 2017 app, copied into `dist/` verbatim. Every build was shipping
  **`keys.json` and 45 `.otf` files** — a credential leak and a font-licensing
  violation, invisible to both typecheck and build. `dist/` went from 123 files
  to 8. Found by this task's own tests on their first run.
- **The asset test counts inlined `data:` URIs as well as emitted files,**
  because Vite inlines assets under 4096 bytes and 11 of the 13 images qualify.
- **`npm run verify`** exists because the deployability tests are meaningless
  against a stale `dist/`.

---

## Whole-branch review and the fix pass

A fresh reviewer on the most capable model read the branch, the spec, the plan
and every ruling above, and verified its claims by compiling the shader on a
GPU and reading pixels back. Both Critical findings were reproduced
independently here before anything was changed.

**C1 — the suite failed 5 runs in 16, and the Task 8 ruling about it was
wrong.** That ruling called it a cold-Vite-transform flake and raised the async
timeout. The real cause was a missing effect dependency: the list and the index
were separate state, and the load effect depended on the index while reading
the track from a ref, so a list swap that happened to pick the same numeric
index was a silent no-op in every respect — React never re-rendered, the load
effect never re-ran, and the hook served the old list's track with no stream
attached. They are now a single `Selection` value. Reproduced deterministically
with two single-track lists, where the collision is guaranteed. **0 failures in
20 runs after.**

**C2 — every mood painted the wrong colour.** three enables colour management,
so `new Color('rgb(69,207,130)')` stores linear-sRGB `(0.0595, 0.6240,
0.2232)`, and a hand-written `ShaderMaterial` receives none of three's output
conversion. That linear value went straight to an sRGB framebuffer: happy
painted `rgb(12,127,46)`. The uniform is now declared already-linear so the
authored bytes survive, and the unconditional `0.8` brightness floor is gone —
it made the ring at rest dimmer than 2017, which had no brightness term at all.
Verified in-browser over a black backdrop, where screen-blend output equals the
source: brightest bar `(59,134,104)` against a predicted `(55,166,104)`, with
channel ratios matching sRGB rather than linear.

**I1 — the ring was never concentric with the wheel** (26.5px out on desktop)
and stayed 396px wide while the wheel scaled to 343px on a phone. The canvas
was pinned to the viewport, but the footer and status message sit in normal
flow and push the wheel up by half their height. The visualizer layer now lives
inside `.wheel_frame` and scales with it. Measured after: wheel centre and
visualizer centre both `(512, 370)`.

**I2 — the progress arc was invisible.** Three declarations were dropped in the
port, so its pie fell through to the same `#141414` as the oval behind it, and
without the 180deg base rotation it would have swept the wrong half. It was
also rendered before the mood wedges, which painted over it.

**I3 — Review Focus 4 says the transport "advances rather than locking"; it
only stopped.** It now advances, with a three-failure guard so an outage cannot
race through the playlist. *Cost if wrong: where exactly three consecutive
tracks are dead but later ones are fine, the listener must skip manually.* The
failure message now clears on the `playing` event rather than when a new `src`
attaches — clearing on attach meant the advance erased its own explanation
before anyone could read it.

**I4 — `preload="auto"` fetched entire tracks** (6.9 MB for the sample in the
evidence record) on page load and on every mood switch, for a visitor who may
never press play. `metadata` gives the same correct duration and arc.

**Re-graded upward from Minor and fixed:** `ENDED` called `nextVideo()` on a
playlist that already auto-advances, skipping every other video — on `rage`,
which has two, one would never be seen; the playlist now loops rather than
freezing on the last frame. And an API-supplied `permalink` reached an `href`
after only `new URL(value, base)`, which passes `javascript:` and off-site
absolutes through untouched; the origin is now checked.

**Test gaps closed:** the YouTube-unavailable test asserted a value equal to its
own initial state and could not fail; the `Visualizer` test asserted the length
of a two-element literal; one test's name claimed to exercise the ring when
jsdom has no WebGL and it rendered the fallback.

---

## Reported from the screenshots, 2026-11-26

**The wheel's absolutely-positioned children were 30px left of centre.** The
2017 `.track_controller` was `display: flex; justify-content: center`, and the
port dropped both declarations. `#inner_oval` and `.marquee` are
`position: absolute` with no `left`, so they depend on their static position —
governed by `justify-content` inside a flex container, and collapsing to the
left content edge inside a plain block. They shared the outer oval's left
tangent.

Restoring flex exposed a second fault introduced by the rebuild: `MoodWheel`
adds a wrapper the 2017 markup did not have, and as the only in-flow child it
became a zero-width flex item at the centre, so all six wedges — also absolute
with no offsets — inherited that position and moved 200px right. The wrapper
is now out of flow.

**The display type was about 2.2x too large.** Measured in a browser rather
than estimated: Dharma Gothic C renders at **0.46x the width** of Big Shoulders
Display at the same size, and 0.87x the cap height. Carrying the 2017 point
sizes (50pt title, 20pt artist, 26pt NEXT VIDEO) across to a far less
condensed face is what made them read as banners.

Resized against the original mock-up, where the title's cap height is about 9%
of the wheel diameter and the artist line about 3.3%: 44px, 16px and 20px,
stated in px because the relationship is to the 400px wheel rather than to a
print measure. The UI face needed no change — Flama Condensed and Barlow
Condensed measure within 2-6% of each other.

*Not a bug, recorded so it is not "fixed" later:* the title is clipped as it
scrolls because the marquee is a 340px box with `border-radius: 170px` and
`overflow: hidden`, so the text passes through a circular window. The mock-up
shows "STAR EATER" cut by the ring in exactly the same way.

---

## Deferred — known, not fixed

| | Why it was left |
|---|---|
| StrictMode double-invokes the graph factory, leaking one `AudioContext` per mount | Development and HMR only |
| `loadIframeApi`'s timeout path leaves the script tag and global callback installed | Only reachable if the API is retried after a timeout |
| A one-track playlist makes `skip()` and `ended` no-ops while `isPlaying` stays true | Needs a curated one-track playlist to occur |
| Bars are phase-offset half a bar (0.45°) against 2017 | Verified on a GPU by the reviewer; visually irrelevant |
| `wallpaper.available` and `DEFAULT_YOUTUBE_PLAYLIST` are exported and never read | Dead code, no behaviour |
| Meyda's deprecated `ScriptProcessorNode` runs on the main thread from load; R3F renders at 60fps even when paused | Battery cost on a phone; a real optimisation pass, not a bug fix |
| 1.20 MB / 342 KB gzip in one chunk | Three.js dominates; code-splitting is its own piece of work |

## Decided by Victor, 2026-11-26

**The retail fonts are untracked.** All 23 `.otf` files were removed from git
tracking and `*.otf` / `*.ttf` added to `.gitignore`. Every one was verified
byte-identical to a copy under the gitignored `public/static/03/Fonts/`
before removal, so nothing was lost; the files remain on disk.

*Carried forward, not resolved:* 22 font blobs remain in git **history**.
Untracking prevents future distribution but does not rewrite the past, so
pushing this repository to a public remote would still publish them. Purging
needs `git filter-repo --path-glob '*.otf' --invert-paths`, which rewrites
every commit hash — a separate, deliberate decision that has not been taken.

**The footer is a collaboration credit.** "a collab between Victor Vuleau &
Kaan Beyhan", each name linking to that person's own portfolio
(`victorvuleau.com`, `www.kaanbeyhan.com`). This replaces the 2017 "Created &
Designed by" line, and resolves the plan's open question about adding a
rebuild attribution: the credit names the collaboration rather than claiming
authorship, so no separate rebuild line is needed.

**The display type is halved again.** The mock-up's own proportions gave 44px
and 16px; Victor halved both to 22px and 8px, because the oversized title is
a feature of the 2017 design he dislikes. This is therefore a deliberate
departure from the original rather than a fidelity fix — the first in the
project — and spec §3's "no redesign" does not apply to a change the designer
of record is asking for.

**The type sizes are now knobs, and NEXT VIDEO is derived.** `--title-size`,
`--artist-size` and `--meta-rise` sit together at the top of `src/styles.css`
and are the only values to touch. `--next-video-size` is
`calc(var(--title-size) * 0.55)` deliberately: when the two were independent,
halving the title left NEXT VIDEO as the loudest text in the wheel. Tying it
to the title makes that impossible.

**The track metadata is anchored to the wheel's centre.** Victor's
recollection was right — the 2017 CSS let the text flow from the top edge of
the 340px marquee box, so the gap between the title and the album art moved
every time the type size changed. It is now centred in the box and lifted by
`--meta-rise`, which makes size and position independent. At the default 90px
the title sits 99px above centre and the artist 75px, matching the mock-up's
own proportions (~100px and ~75px).

*Still open:* at 8px the artist line renders 10px tall, below comfortable
reading size for a condensed face. Victor is tuning these by eye.

## History purge, 2026-11-26

Git history contained more third-party material than the fonts alone:

| Removed from all history | Why |
|---|---|
| 23 `.otf` (Dharma Gothic C, Flama Condensed) | Commercial desktop licences; no redistribution right |
| `LeP_History.mp3` (9.4 MB) | An audio track |
| `nicotine_by_senzune-dcpwehb.png` (9.6 MB) | Third-party artwork — the filename is a DeviantArt pattern |
| `fisherman.jpg` (561 KB) | Unknown provenance; already deleted in the working tree |
| `powered_by_SC_large_white.png` | SoundCloud branding, for a service no longer in the product |

Rewritten with `git filter-branch --index-filter` over all refs, then
`refs/original` dropped, reflogs expired and `gc --prune=now --aggressive`.

Two things worth recording. The **first pass missed four files**, because the
duplicated `public/` and `static/` trees meant the same assets lived at
different paths in different eras of the history; exact paths were not
enough and the second pass used glob pathspecs. And the rewrite **could not
run against a dirty tree**, so the five uncommitted files were copied out,
restored afterwards and verified by checksum — all five matched.

Result: zero matches for every pattern across all refs, the two licensed
`woff2` files untouched, all 23 commits preserved, `git fsck` clean, build
and tests passing. `.git` went from 21 MB to 340 KB.

A full pre-rewrite backup — an all-refs bundle plus a tar of the working
tree including the gitignored `03/` originals — is at
`../vixmix-prepurge-backup-20261126/`. Every commit hash in this repository
changed, which is harmless here (solo, no remote, no downstream clones) but
would not be if that ever stops being true.
