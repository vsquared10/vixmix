# vixmix — Audius rebuild

**Date:** 2026-11-25
**Status:** Design, approved pending read
**Supersedes:** the "intentionally frozen" framing in the current `CLAUDE.md`

---

## 1. Intent

Rebuild vixmix as a working, living portfolio piece. Two purposes, in Victor's
words: showcase developer skill and creativity, and share his favourite music
with other people in a fun and visual way.

It keeps the name **vixmix** and replaces the 2017 version at
`victorvuleau.com/vixmix`.

### Why now

The app is currently dead, not merely old. Its SoundCloud `client_id` returns
`401` on every endpoint, so no audio loads at all. The choice was never "leave
it working but dated" — it was freeze a broken artifact, or rebuild.

### On the original collaboration

The 2017 app was a collaboration with designer Kaan Beyhan: his visual
execution, Victor's vision, jointly. That relationship is intact, and the
original design ships as-is in this rebuild (§7.3). The **Radd.io** identity —
the `raddio` branch and `02_Radd.io - Playing.jpg` — is the one piece of that
collaboration being dropped; it was a naming direction Victor never liked. The
footer credit for the original design is **kept**.

Visual refinement and experimentation is explicitly a *later* iteration, not
part of this rebuild.

---

## 2. Goals

1. Audio plays for any visitor with no account, no login, no install.
2. The radial equalizer is driven by **real FFT data from the actual audio** —
   not simulated, not pre-baked analysis.
3. Six curated mood playlists, each pairing songs with a mood-matched YouTube
   video playlist. The pairing is the idea and it survives intact.
4. Curation stays live-editable: adding songs or videos must not require a
   code change or a redeploy.
5. Demonstrates current frontend ability — TypeScript, WebGL/shaders, real-time
   audio DSP — in a way that reads as craft rather than template.
6. Zero recurring cost. No server, no API key, no quota ceiling.

## 3. Non-goals

- **No visitor-supplied audio.** No drag-and-drop, no microphone, no tab
  capture. Explicitly rejected: "Not interested in giving folks a basic way to
  visualize their own tracks. Plenty of services for that already."
- **No Spotify.** Technically impossible (§5.1), not a scoping choice.
- **No SoundCloud Pro**, for now. The seam in §7.2 keeps the door open.
- **No visual redesign.** Ships the 2017 design; refinement is a later pass.
- No visitor accounts, no persistence, no backend of any kind.
- Not a discovery product. It plays Victor's picks, not a recommender.

## 4. Anti-goals

Things that would make this a failure even if it technically shipped:

- A visitor needs an account, an install, or any configuration to hear
  anything. (One click to start playback is in bounds — see §7.5.)
- The visualizer reads as an off-the-shelf preset rather than as vixmix's own
  design. The objection is to *dropping in someone else's preset engine* (a
  Butterchurn/Milkdrop embed, say) and calling it the work — not to the Winamp
  lineage itself, which is acknowledged inspiration (§9).
- A recurring subscription becomes load-bearing.
- It breaks again the next time one vendor changes an API.
- The rebuild loses the visual identity that made the original recognisable.

---

## 5. Constraints

All verified on 2026-11-25 rather than assumed.

### 5.1 Spotify cannot drive the visualizer — structural

The Web Playback SDK decodes inside an Encrypted Media Extensions iframe. There
is no handle to attach to a Web Audio graph, so `AnalyserNode` cannot read it.
Both fallbacks are closed for an app registered today: `preview_url` returns
null and `audio-features` / `audio-analysis` are deprecated (Spotify's
2024-11-27 change). It also requires **Premium on the listener's side**, which
fails Goal 1 on its own. Non-starter.

### 5.2 YouTube exposes neither audio nor pixels

The IFrame API is `postMessage` control only. Audio decodes in a cross-origin
iframe on `youtube.com`; a `MediaElementSource` pointed at cross-origin media
without permissive CORS emits zeros, and we do not control YouTube's headers.
There is no documented way to read frame data either.

**Consequence for the visual layer:** overlay graphics can react to the *audio*,
never to the *video*. Interaction between the two happens through CSS
`mix-blend-mode`, not by sampling frames.

### 5.3 SoundCloud is alive but a poor fit

Self-serve API keys returned in May 2026, gated behind an Artist Pro
subscription (~$99/yr). `/stream` now returns AAC/HLS transcodings behind an
`Authorization: OAuth` header plus a client secret, so it requires a server.
Playback is capped at 1,500 requests/24h per `client_id`. HLS *is* analysable
(MediaSource is not DRM-protected), so the visualizer would survive — but the
cost, the server and the traffic ceiling all fail Goal 6.

Victor's additional reason for parking it: the original SoundCloud playlists
"are not super highly curated" — curation stopped when the site stopped being
hosted — so the thing the money would preserve is not worth preserving.

### 5.4 Audius clears every constraint — including the one that mattered

Verified live: no API key, full-length `audio/mpeg` (not 30s previews), official
SDK `@audius/sdk` v17 (Apache-2.0). Tracks carry a native `mood` field alongside
`genre`, and the platform skews toward the bass/trap/electronic scene the
original curated.

**The critical verification.** Goal 2 depends on CORS surviving the *entire*
redirect chain, not just the first hop: discovery node → creator node → R2
storage. If only the early hops carried the header, `crossorigin="anonymous"`
plus `createMediaElementSource` would yield an analyser full of zeros and the
visualizer would be silently dead. Confirmed with an explicit `Origin` header:

```
HTTP/2 302   → creatornode.audius.co        access-control-allow-origin: *
HTTP/2 307   → *.r2.cloudflarestorage.com   access-control-allow-origin: *
HTTP/1.1 206   Content-Type: audio/mpeg     Access-Control-Allow-Origin: *
               Content-Range: bytes 0-1023/6959221
```

All three hops carry it, and the final audio response honours Range requests,
so seeking works. The architecture is sound. Re-verified unauthenticated on
2026-11-26; the chain was two hops that time rather than three, with CORS `*` on
each, so the hop count varies but the guarantee holds.

**One qualification on "no API key", added 2026-11-26.** Audius SDK
documentation now advertises an `apiKey` and usage plans (free tier: 10
requests/second, 500,000/month). The open REST endpoints this build uses accept
no key, require no auth header, and return no rate-limit headers — re-verified
across the host list, trending, playlist search, playlist tracks and the stream
redirect. So Goal 6 holds today. It is recorded as a **watch item** rather than
a settled fact: an advertised free tier appearing alongside unmetered public
endpoints is how metering usually arrives. If it does, it is absorbed by
`trackStreamUrl` behind the §7.2 `AudioSource` seam and touches nothing else.

**This also settles the SDK question in §7.8 in favour of plain `fetch`.**
`@audius/sdk` carries 34 runtime dependencies — a wallet and chain stack
(`@audius/hedgehog`, `viem`, `@solana/spl-token`, `@wormhole-foundation/sdk`,
`borsh`) that exists to sign on-chain writes, which this build never performs.
Discovery has consolidated to a single gateway host, so the SDK's one plausible
read-side advantage, node selection and failover, no longer has anything to do.
Details in the research record.

### 5.5 The repo cannot currently render the app at all

Worse than a font problem. `main.css` makes **14 references into the gitignored
`03/` directory**, and only 2 are fonts. The other 12 are the entire UI: all six
mood-tab glyphs, play/pause, next/previous, like/liked, and the oval plates.
`03/` has **zero tracked files**. A clean clone renders nothing.

A parallel, committed copy of 23 `.otf` files sits unused at
`public/static/styles/`, referenced by nothing.

**This makes committing the asset pack the highest-priority implementation
step** (§7.7), not a cleanup task.

### 5.6 Other pre-existing issues the rebuild absorbs

- **Shuffle is a race.** YouTube documents that shuffle "will not persist if you
  load or cue a different playlist", which is why `shuffleVideos()` fires on a
  500ms `setTimeout` after each mood switch. On a slow connection, shuffle
  silently does not apply.
- **The API key was never secret.** `keys.json` is fetched client-side at
  runtime, so both keys were always readable by any visitor.
- **Font licensing.** The 23 committed `.otf` files are commercial retail faces,
  not Google Fonts as long assumed. Resolved by substitution — see §7.3.
- **Resolved, for the record:** the working tree refused all writes. Cause was a
  Time Machine `group:everyone deny` ACL carried over when the repo was ported
  from an external drive; ACLs override POSIX mode, so `chmod` had no effect.
  Cleared with `chmod -R -N`.

### 5.7 Video curation is alive but thin

All seven YouTube playlists still resolve. Approximate counts: happy 4, rage 2,
energetic 3, chill 14, sexy 3, bummed 3, default 2. Nothing is deleted or
private — this is a filling-in job, not a rebuilding job, and per Goal 4 it
needs no code changes.

---

## 6. Approaches considered

| | Approach | Trade |
|---|---|---|
| 1 | **Audius swap, same soul** — keep the architecture, change the source | Must re-curate; Audius catalogue ≠ SoundCloud catalogue |
| 2 | **SoundCloud Pro** — pay, add a serverless token route, HLS via hls.js | $99/yr forever, a server, a 1,500/day ceiling, revocable keys |
| 3 | **Source-agnostic visualizer** — visitor brings the audio | Loses the curation, which is half of what vixmix is |

**Chosen: Approach 1.** The only one satisfying Goal 1 and Goal 6 simultaneously
while keeping the curation, which is the half of the product Victor cares most
about sharing. Approach 2 was rejected on cost and architecture once Victor
confirmed the legacy curation is not valuable. Approach 3 was rejected outright
as a commodity.

---

## 7. Design

### 7.1 Shape

```
┌──────────────────────────────────────────────┐
│  YouTube IFrame  (muted, shuffled, by ID)    │  ← video wallpaper, untouched
│  ┌────────────────────────────────────────┐  │
│  │  WebGL canvas, transparent             │  │  ← Three.js / R3F
│  │  mix-blend-mode over the video         │  │     audio-reactive only
│  │        ╭─ ring shader ─╮               │  │
│  │        │   album art   │               │  │
│  │        ╰───────────────╯               │  │
│  └────────────────────────────────────────┘  │
│  mood wheel · transport · track meta (DOM)   │  ← accessible, real links
└──────────────────────────────────────────────┘
```

### 7.2 Audio pipeline

```
Audius SDK ─→ stream URL ─→ <audio crossorigin="anonymous">
                                   │
                        createMediaElementSource
                                   │
                    ┌──────────────┴──────────────┐
                AnalyserNode                   Meyda
             (FFT bins → ring)        (centroid, flux, loudness
                    │                   → palette & overlay)
                    └──────────────┬──────────────┘
                              destination
```

The source sits behind a single `AudioSource` interface even though only one
implementation ships. Audius, and any later SoundCloud shelf, both resolve to a
node that connects to the same analyser — roughly thirty lines, and it makes a
future source addition a non-event rather than a rewrite.

### 7.3 Visual layer

**The 2017 design ships as-is, with one forced exception.** The twelve `@3x`
PNGs move from the gitignored `03/` into tracked asset paths (§7.7). No redraw,
no SVG conversion, no re-layout. Visual refinement is a later iteration.

**The exception is typography.** Dharma Gothic C and Flama Condensed are *not*
Google Fonts — both return HTTP 400 from the Google Fonts API. They are
commercial retail faces (Flat-It and Feliciano Type respectively), and shipping
them as raw `.otf` on a public site exceeds a desktop licence. Substitutes,
verified available on Google Fonts:

| 2017 face | Role | Replacement |
|---|---|---|
| DharmaGothicC-BoldItalic | display | **Big Shoulders Display** |
| FlamaCondensed-Medium | UI / track meta | **Barlow Condensed** |

Big Shoulders Display is the closest open match for Dharma Gothic's ultra-tall
condensed display character; Barlow Condensed is a close humanist-condensed
match for Flama. Neither has a true italic, so the display face loses the
original's oblique — this is a visible, if small, departure from the 2017 look
and the only one in this build. Self-hosted as subsetted `woff2` rather than
loaded from Google's CDN, preserving the self-contained constraint and avoiding
a third-party request per visit.

If exact fidelity to the original ever matters more than cost, retail webfont
licences for both families are purchasable; that would restore the 2017
typography without changing anything else in this design.

Three.js r187 through `@react-three/fiber` v9. The ring becomes a GLSL shader
fed by an FFT data texture, replacing 400 per-frame `canvas2d` stroke calls.
Meyda's spectral features drive character — centroid to brightness, flux to
motion — so the overlay responds to the *texture* of the sound, not only its
amplitude. Per §5.2 the overlay composites with the video via `mix-blend-mode`;
it cannot read it.

The six mood colours carry over unchanged:

| Mood | Colour | Audius mood mapping |
|---|---|---|
| happy | `rgb(69,207,130)` | Upbeat, Excited |
| rage | `rgb(255,157,157)` | Aggressive, Fiery |
| energetic | `rgb(255,188,118)` | Energizing, Rowdy |
| chill | `rgb(112,181,204)` | Peaceful, Easygoing |
| sexy | `rgb(159,143,207)` | Sensual, Romantic |
| bummed | `rgb(67,102,122)` | Melancholy, Sentimental |

### 7.4 Curation model

**Six moods, fixed for this build.** The wheel is six baked-in segments;
changing the count is a layout change, not a config change. Victor may revisit
later. (The original designer evidently considered it — there is an unused
`8_Add Tab@3x.png` in the asset pack.)

One config object is the whole curation surface:

```ts
type Mood = { audiusPlaylistId: string; youtubePlaylistId: string; color: string };
```

Both platforms are read by ID at load time, so adding a song on Audius or a
video on YouTube appears on next page load with no commit and no redeploy.
Audius `mood` tags are a *discovery aid* while curating, not a runtime query —
the playlists stay hand-picked.

**Curation is Victor's, and runs parallel to the build.** The Audius account
exists; the six playlists do not yet. The build must therefore not block on
them: the config ships with a placeholder per mood, and the six IDs drop in when
ready. The YouTube playlist IDs are reused unchanged from the 2017 code.

### 7.5 Interaction decisions

- **One click to start is in bounds.** No browser permits audible autoplay
  without a user gesture, and `AudioContext` cannot start without one, so the
  anti-goal is read as "no account, no install, no configuration". The muted
  video wallpaper still autoplays on load, so the page is alive before any
  interaction. The 2017 resting state ("PRESS PLAY") is preserved.
- **The full 2017 ring is in scope:** circular progress arc, elapsed/remaining
  readouts, scrolling marquee title, keyboard controls (space/enter, arrows),
  "NEXT VIDEO", and the heart. The progress arc needs rebuilding — the 2017 CSS
  clip/rotate trick stops working once the ring is a shader.
- **The heart stays decorative.** It was already purely visual in 2017
  (`toggleClass("heart hearted")` and nothing else). §3 forbids persistence, so
  it remains ornament — deliberately, not by accident.
- **Video stays decoupled from the track**, as in 2017: independent shuffle,
  and "NEXT VIDEO" re-rolls the visual without touching the audio.
- **The transport's hover-reveal does not carry over to touch.** In 2017 the
  play/skip/back controls fade in on `mouseenter` over the wheel and fade out on
  `mouseleave`. Touch devices fire neither reliably, so on a phone the controls
  can disappear after the first interaction with no way to bring them back. The
  rebuild keys the reveal on `(hover: hover)` and leaves the controls
  permanently visible otherwise. This is a bug fix, not a redesign: the desktop
  behaviour is unchanged.

### 7.6 Removals

- **The YouTube Data API and `gapi` go.** Verified against the IFrame API
  reference: playlists load by ID via `loadPlaylist({list, listType, index})`,
  which the 2017 code already does. The Data API was used *solely* to read
  `pageInfo.totalResults` for a random start index.

  `getPlaylist().length` replaces it — but **gated on a player event, not
  swapped in directly.** `getPlaylist()` returns nothing until the playlist has
  loaded, so a naive substitution reintroduces exactly the race in §5.6.
- **`keys.json` goes**, having nothing left to hold.
- **jQuery goes.**
- **The duplicated `public/`, `public/static/`, `static/` style trees** collapse
  to one.

### 7.7 First implementation step: rescue the assets

Before any rebuild work, the twelve UI PNGs and two fonts must come out of the
gitignored `03/` and into tracked paths, with `main.css` references updated.
Until this lands, nothing can render for anyone but Victor. Drop
`02_Radd.io - Playing.jpg` and `Mock-Ups/` — neither ships.

### 7.8 Stack and delivery

Vite · React · TypeScript · Three.js r187 · @react-three/fiber v9 · Meyda v5.6 ·
@audius/sdk v17. Static build, no server, no API route.

**Delivery: vixmix deploys as its own Vercel project; the portfolio rewrites
`/vixmix` to it.** This supersedes the original "drops into `public/vixmix/`"
constraint. Rationale in §7.9. Vite `base: './'` so assets resolve relative to
the page under any prefix, plus a redirect from `/vixmix` to `/vixmix/` — a
static index resolves at the trailing-slash form and 404s without it.

### 7.9 Why not a monorepo, and why not committed build output

Three options were weighed against a stated preference for best practice.

**Commit `dist/` into the portfolio.** Rejected. Committing build output is an
anti-pattern: minified diffs are unreviewable, the deployed artifact can drift
from source with nothing to detect it, and no commit in either repo reliably
corresponds to what is live.

**vixmix as a workspace inside the portfolio repo.** Rejected — this is the
"couples them" case. Concretely: vixmix's build becomes a step in the
portfolio's build, so a Three.js major bump, a Node version change, or a
transitive install failure in a hobby visualizer takes down the personal site.
Both projects must then agree on package manager and Node version, every vixmix
commit triggers a portfolio rebuild, and this repo's history either gets
grafted in by subtree surgery or abandoned.

**Separate Vercel project plus a rewrite.** Chosen. Independent builds and
independent failure domains — vixmix breaking is invisible to the portfolio. No
committed artifacts. This repo keeps its own history, its own CI, and free
preview deploys per branch. Visitors see `victorvuleau.com/vixmix` unchanged.
Costs: one extra free Vercel project, one proxy hop, and the base-path detail
noted in §7.8.

**The governing principle**, in Victor's words: the portfolio must not hinge on
any single project's dependency tree or fault tolerance — *no single project
should derail visibility of the others*. This is a standing constraint on
portfolio architecture, not a judgement about vixmix specifically, and it
applies to every future project hosted under the same domain. Any later piece
follows the same pattern: its own project, its own build, a rewrite from the
portfolio.

---

### 7.10 Mobile

Mobile is a first-class target, not a graceful degradation — a large share of
visitors will arrive on a phone. But the 2017 layout is a single 400px radial
assembly whose six mood tabs are positioned by hand-tuned percentages and
sub-degree rotations. Reflowing it means redesigning it, which §3 rules out, and
the 2019 `responsive` branch is the evidence: it tried percentage-based sizing,
broke the tab composition, and was abandoned with the alternate geometry
commented out in place.

So the rebuild scales rather than reflows:

- The wheel is laid out once at its native 400px and scaled to fit the viewport
  with a single `transform: scale()` on the assembly. Every hand-tuned
  relationship inside it survives untouched, at any size.
- What moves is only what is *outside* the wheel: track metadata, the footer and
  the "NEXT VIDEO" affordance stack vertically below it instead of sitting
  beside it.
- Controls stay visible per §7.5, and tap targets are checked against the 44px
  minimum after scaling — a 4%-wide control on a wheel scaled to 320px is 13px,
  so the transport needs a floor on its hit area independent of its painted size.
- The video wallpaper keeps `object-fit: cover`, so portrait crops the frame
  rather than letterboxing it.

This is deliberately a small set of tweaks. A layout that is genuinely designed
for a narrow portrait viewport is a visual-refinement question (§9), and it needs
the designer's eye, not the builder's.

## 8. Left to the builder

- Exact ring shader formulation and which Meyda features map to which visual
  parameter — to be tuned by eye against real tracks.
- Reduced-motion and no-WebGL fallbacks.
- The exact scale curve and breakpoints implementing §7.10, and the transport's
  minimum hit area.
- Subsetting the two replacement faces to the glyphs actually used, and whether
  the display face needs a synthetic oblique to approximate the original italic.

**No product decisions remain open.** Every item above is the builder's to
settle.

## 9. Follow-on work, not in scope

- **Rewrite `CLAUDE.md`.** It forbids framework migration, build tooling and
  touching the curation; it describes a frozen artifact and is now wrong in
  almost every particular.
- Visual refinement and experimentation on the 2017 design (§1).
- A SoundCloud shelf, if Artist Pro is ever subscribed (§7.2 seam).

### Switchable visualizations and user controls — the Winamp nod

Victor's early inspiration was Winamp, and the natural extension of this
rebuild is to let the visitor choose *what kind* of visualization is shown and
expose some control over it, in the spirit of Winamp's swappable visual plugins.

This is follow-on rather than scope because the current build has to earn it
first: the point of §7.2's single-analyser design and §7.3's shader approach is
that the audio signal arrives in one place, in a form any number of renderers
can consume. Once the radial ring is a shader fed by an FFT texture, a second
or third renderer is a sibling of it, not a rewrite around it.

To make that true rather than hopeful, the ring ships as the first
implementation of a named contract rather than as the only renderer: a
`Visualizer` component type taking the shared `AudioGraph` and the active mood
colour, with the analyser, the FFT texture and the Meyda features owned by the
graph above it. Adding a second renderer is then registering it in a list. The
contract costs nothing now and is the whole difference between a toggle and a
rewrite — the same reasoning as the `AudioSource` seam in §7.2.

Two notes for whoever picks this up:

- The controls are the interesting half, and the harder one. Winamp's appeal was
  not only that visuals changed but that they felt *tweakable* — so this wants
  real parameters (sensitivity, bar count, decay, palette, blend mode) exposed
  in a way that fits the ring's visual language rather than a settings panel
  bolted beside it.
- Per §4, the aim is visualizations that are vixmix's own, in Winamp's spirit.
  Embedding an existing preset engine would satisfy the feature and defeat the
  purpose.
