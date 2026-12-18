# Atomic Bombs 3.4 → Kupol: Stage 2 runtime timeline port

**Status:** IMPLEMENTED as a standalone visual runtime contract.  
**Browser/Cesium integration:** NOT PROVEN.  
**Physics, platform QA and release:** NOT PART OF THIS STAGE.

## Pinned source

- Repository: https://github.com/Cryptopiy/Claude-Opus-5.5-Atomic-Bombs
- Upstream branch checked: `main`
- Exact source commit revalidated on 2026-12-16 (Asia/Bangkok): `7608d572675e5914dabf0e80f65ffc2593d24f78`
- Source path: `games/atomic-bombs/scripts/fx/explosion_profile.gd`
- Source blob SHA: `5e1bd7f8aeac020bbc2c73c3ae8261a76493efe7`
- Relevant source contract: visual tracks are evaluated from absolute scene age; the original `art_at` path samples strictly increasing keyframes. This supports deterministic replay and seeking without accumulating frame deltas.

## Kupol implementation

- `src/game/client/atomicBombsTimeline.js` — JavaScript timeline validator, immutable compiled tracks and deterministic sampler.
- `src/game/client/atomicBombsTimeline.test.mjs` — unit tests for interpolation, clamping, seeking, immutability, input validation and visual-only boundaries.
- `THIRD_PARTY_NOTICES.md` — source path, exact upstream commit/blob SHA, licence, attribution and integration status.

The implementation re-expresses the source behaviour in native JavaScript; it does not execute or embed Godot, and it is not a verbatim GDScript copy. Source code licence: MIT. Attribution retained: **Cryptopiy (github.com/Cryptopiy)**. The source MIT notice is at https://github.com/Cryptopiy/Claude-Opus-5.5-Atomic-Bombs/blob/7608d572675e5914dabf0e80f65ffc2593d24f78/LICENSE.

## Scope and safety boundary

The contract permits only normalized visual channels: flash, fireball, shockwave, cloud, dust, debris and environment response. Each value is in `[0, 1]`; the example sequence is an artistic fixture. The schema rejects extra profile/key fields and unknown channels.

It intentionally contains no explosive yield, thermal output, physical radii, pressure, damage calculations, targeting/placement coordinates or weapon-design parameters. It does not import upstream models, textures, audio, music, scenes, Godot shaders or any third-party material. Existing Kupol legacy profile JSON and OGG files remain **NOT PROVEN**.

## Verification boundary

This stage establishes the pure timeline contract and its unit-test coverage. It does not yet wire the contract into the Cesium renderer or replace the legacy UI. Production rendering, camera/replay controls, mobile performance and the Windows package must be checked on a later common candidate SHA.


## Stage 3 — browser visual-preview integration

**Status:** implemented in the UI; browser QA pending on the PR candidate SHA.  
**Cesium 3D integration:** NOT PROVEN.

- `src/game/client/atomicBombsPreview.js` mounts a self-contained preview inside the test-range panel.
- The preview samples `DEFAULT_VISUAL_TIMELINE` using the absolute scene-time contract and drives the deterministic playback reducer.
- Controls: play/pause, replay, absolute seek, signed review speed, loop and cinema flag.
- The canvas is an artistic 2D composition driven only by normalized channels. It does not calculate physical effects, location, dimensions, yield, damage or other operational parameters.
- Closing the details panel pauses playback; destroying the range removes the component and cancels its animation frame.
- `scripts/atomic-bombs-preview-smoke.mjs` verifies playback, pause, seek, option wiring and the 390px mobile layout in Chromium.
- The two release workflows run this browser gate after the existing range smoke.

This stage proves UI wiring only when the browser workflow is green. It does not replace the legacy effects path, establish Cesium 3D parity with Atomic Bombs 3.4, clear legacy audio/assets, or authorize a release. The next stage is a source-attributed, presentation-only Cesium renderer with mobile fallback tests, followed by a staged replacement of the legacy path.


## Stage 4 — Cesium 3D visual-preview layer

**Status:** integrated as a separate Cesium data source; multi-platform QA pending on this commit.  
**Visual scope:** normalized artistic channels only; no real-world scale or physical-effect outputs.

- `src/game/client/atomicBombsPreview.js` now mounts five Cesium entities (core, column, cloud cap, ground haze and an outline ring) in a dedicated `CustomDataSource` named `atomic-bombs-visual-preview`.
- The entities are sampled from the same absolute-time normalized timeline as the 2D canvas; both views stay synchronized during play, pause, seek, reverse and replay.
- The preview is shown only when the test-range panel and preview disclosure are open and a location has been selected. Closing/collapsing hides the Cesium data source; destroying the panel removes it.
- All sizes are arbitrary artistic display units in the preview layer. They are not measured or derived blast dimensions, damage radii, thermal values or physics.
- `scripts/atomic-bombs-preview-smoke.mjs` now checks the selected-city anchor, five live Cesium entities, valid positions/geometries, collapse/reopen visibility and the mobile viewport.
- Both release workflows already include this test and will rerun against the new commit.

This is a visual integration milestone only. It does not replace the existing test effect renderer, clear legacy media rights, or establish full upstream visual parity. Browser/Android/Windows regressions must pass before considering the stage complete.
