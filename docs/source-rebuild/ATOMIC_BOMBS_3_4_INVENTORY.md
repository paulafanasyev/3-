# Atomic Bombs 3.4 → Kupol: source inventory and integration gate

**Audit date:** 2026-12-19  
**Upstream:** [Cryptopiy/Claude-Opus-5.5-Atomic-Bombs](https://github.com/Cryptopiy/Claude-Opus-5.5-Atomic-Bombs)  
**Imported source reference:** `main` at `7608d572675e5914dabf0e80f65ffc2593d24f78`  
**Release identified upstream:** Atomic Bombs 3.4; credits identify Godot Engine 4.7.2-stable.  
**Kupol baseline:** `main` at `07823ed2e369a5121cd8e7722393fa0badf884c6` when this inventory branch was created.

## Purpose and port boundary

This is an inventory and rights-screening record, not a claim that Godot content has been ported. Godot scenes, GDScript and Godot shaders are source material for an implementation in Kupol's JavaScript/WebGL/Cesium runtime. They must be re-expressed as browser-native systems; Godot scenes or the upstream Windows runtime must not be shipped in the web application.

The rebuild remains an educational, fictional visual simulation. This inventory deliberately excludes operational targeting, placement, construction or use instructions.

## Upstream structure inventory

The recursive Git tree at the pinned source SHA contains **2,470 entries** in total. Within `games/atomic-bombs/`, extension counts are:

| Source class | Count | Port treatment |
|---|---:|---|
| GDScript (`.gd`) | 104 | Read and map behavior to JavaScript modules; no direct runtime reuse |
| Godot scenes (`.tscn`) | 6 | Recompose as Cesium entities, browser UI and scene/state composition |
| Godot shaders (`.gdshader`, `.gdshaderinc`) | 30 | Reimplement as WebGL-compatible shader/material passes; validate on target browsers |
| GLB/GLTF models | 622 | Asset-by-asset provenance and technical screening before any use |
| Raster images | 23 | Asset-by-asset provenance and technical screening before any use |
| Audio files (`.wav`, `.ogg`, `.mp3`, `.flac`) | 319 | No copying until each source and redistribution terms are checked |

These counts are a tree inventory, not a count of approved or usable Kupol assets. The upstream project tree includes project code, runtime material and supporting files; counts do not imply every item belongs to the upstream author.

### Functional source map

| Area | Upstream paths / indicators | Kupol adaptation target | Status |
|---|---|---|---|
| Project/runtime configuration | `games/atomic-bombs/project.godot`, `scripts/core/` | Runtime lifecycle, deterministic state and configuration | NOT PORTED |
| Scene composition | `scenes/main.tscn`, `scenes/*test.tscn` | Cesium scene layers and application composition | INVENTORIED |
| Simulation/effect logic | `scripts/bombs/`, `scripts/fx/`, `scripts/physics/`, `scripts/world/` | Educational event timeline and visual state transitions | INVENTORIED |
| Camera/observation | `scripts/video/`, `scripts/city_v3/` | Cesium camera modes, observer presets and Cinema controls | INVENTORIED |
| Interface and controls | `scripts/ui/`, `scripts/tools/` | Browser HUD, profile catalogue, pause and timeline UI | INVENTORIED |
| Rendering | `shaders/` | WebGL materials and post-processing, not direct Godot shader execution | INVENTORIED |
| Data/profile definitions | `data/`, `data/profiles_v2/`, `data/range_v2_layout.json` | Validated, non-operational visual profiles and environment data | INVENTORIED |
| Sound | `scripts/audio/`, `docs/v2/SOUND_SOURCES.md`, `assets/audio/` | Only newly synthesized or individually cleared audio | RIGHTS REVIEW REQUIRED |

The upstream shader set includes atmosphere, terrain, sky/weather, glass, dust, debris, destructible surfaces, explosion volume, shockwave, range effects, vegetation, urban materials and water. This is a feature-family index only; it does not authorize a direct translation or asset copy.

## License and attribution gate

The following upstream declarations were read at the pinned SHA:

- Root `LICENSE`: MIT for upstream code.
- Root `LICENSE-ASSETS.md`: original non-code project assets are CC BY 4.0, with attribution **“Cryptopiy (github.com/Cryptopiy)”** and a link to [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
- Root `NOTICE.md` and game-level `games/atomic-bombs/NOTICE.md`.
- `games/atomic-bombs/LICENSE`, `LICENSE-ASSETS.md`, `CREDITS.md` and `CREDITS_RU.md`.
- `games/atomic-bombs/docs/v2/MATERIALS_V2.md`.
- `games/atomic-bombs/docs/v2/SOUND_SOURCES.md`.

**Code rule:** when substantial upstream code is adapted, retain the applicable MIT copyright and permission notice in the adapted file or accompanying notices. Do not treat the upstream MIT license as covering non-code assets.

**Original-asset rule:** only assets positively identified as original to this project may be considered under CC BY 4.0, with the required creator attribution and license link.

**Third-party rule:** the materials register identifies Poly Haven and ambientCG surface sources as CC0 1.0; individual entries and source mapping must remain attached to any reused texture. The sound register identifies OpenAIR impulse responses (CC BY 4.0), Canyon Soundings (CC0), Freesound CC0 recordings, Sonniss GDC bundle composites, Articulated Sounds, ElevenLabs recordings and owner recordings/synthesis. Those entries do not establish a blanket license for all files in the audio directory. Each selected item needs a source-to-file mapping and applicable terms verified. Do not distribute third-party audio as a standalone sample library.

**Runtime rule:** do not include the upstream Windows launcher, Python embedded runtime, Godot executable or Godot export runtime in Kupol browser builds. Any independently selected dependency retains its own license and notice.

## Kupol provenance register

No upstream models, textures, audio, scenes or code are imported by this inventory change. Therefore no asset is approved for integration by this document.

| Kupol destination / proposed family | Exact upstream source path | Source SHA | License / attribution | Integration status |
|---|---|---|---|---|
| Future JavaScript core adaptation | `games/atomic-bombs/scripts/core/**` | tree at `7608d572675e5914dabf0e80f65ffc2593d24f78`; per-file blob SHA must be recorded at adaptation | MIT; preserve notice | NOT PORTED |
| Future visual/effect logic | `games/atomic-bombs/scripts/fx/**`, `scripts/physics/**`, `scripts/world/**` | same pinned tree; record each selected blob SHA | MIT; preserve notice | NOT PORTED |
| Future scene composition | `games/atomic-bombs/scenes/**` | same pinned tree; record each selected blob SHA | MIT code / CC BY 4.0 original scene content, subject to third-party components | NOT PORTED |
| Future shader reimplementation | `games/atomic-bombs/shaders/**` | same pinned tree; record each selected blob SHA | MIT code; preserve notice | NOT PORTED |
| Future surface materials | `games/atomic-bombs/docs/v2/MATERIALS_V2.md` and individually mapped source asset | same pinned tree; per-file blob SHA required | CC0 1.0 for named Poly Haven/ambientCG sources; original content CC BY 4.0 | NOT APPROVED until mapped |
| Future sound selection | `games/atomic-bombs/docs/v2/SOUND_SOURCES.md` and exact selected audio path | same pinned tree; per-file blob SHA required | Mixed third-party terms; verify individually | NOT APPROVED |
| Future profiles/data | `games/atomic-bombs/data/**` | same pinned tree; record each selected blob SHA | MIT code/data where applicable; inspect embedded third-party content | NOT PORTED |

For every later integration, extend this table with the exact source path, blob SHA, Kupol destination path, license, required attribution, review evidence and final status. Use **NOT PROVEN** rather than assuming provenance when a source cannot be established.

## Next source-based implementation stages

1. Finish a path-level mapping of runtime/core, scene composition, camera, effects, UI, timeline/Cinema, profiles and sound to existing Kupol modules.
2. Select one self-contained, code-only subsystem and port it to JavaScript with MIT notice retention and focused unit tests.
3. Port visual effects as browser-native WebGL/Cesium passes; verify graceful capability fallbacks.
4. Review each proposed non-code asset individually and update `THIRD_PARTY_NOTICES.md` plus this provenance register before integration.
5. After the coherent port is complete, run Browser/Cesium, Android emulator/Chrome and Windows regressions on the same candidate SHA.

**Current gate:** inventory recorded; no source-based runtime port, asset clearance, cross-platform QA or release is claimed by this change.


## Stage 2 — path-level port map (2026-12-20)

**Live ref check before this update**

- Kupol `main`: `07823ed2e369a5121cd8e7722393fa0badf884c6`.
- Atomic Bombs upstream `main`: `7608d572675e5914dabf0e80f65ffc2593d24f78`.
- The two refs currently resolve to the same SHAs recorded in Stage 1. No upstream source was copied in this stage.

### Verified source-to-target map

| Upstream source at pinned SHA | Verified source blob SHA | Browser/Cesium responsibility | Kupol destination / existing evidence | Status |
|---|---|---|---|---|
| `games/atomic-bombs/project.godot` | `98b81858ec4913989d1f63a352378dd0d326481f` | Translate app configuration and global visual state; do not emulate Godot autoload/runtime | New `src/kupol-range/` module boundary to be created in a later implementation stage | MAPPED |
| `games/atomic-bombs/scripts/core/game.gd` | `08a811fccf018a57a4b1c1d75b06c6bc7a510bf7` | Settings/state contract only: locale, quality, time-of-day, pause, time scale, HUD and film-grain preferences | New browser-native `src/kupol-range/core/viewer-state.js` (proposed) | SELECTED FOR FIRST CODE PORT |
| `games/atomic-bombs/scenes/main.tscn` and `scenes/*test.tscn` | Per-file blob SHAs not yet collected | Compose Cesium primitives, post-process stages and browser panels; no TSCN execution | New `src/kupol-range/scene/` (proposed) | PATH FAMILY MAPPED; individual scene review pending |
| `games/atomic-bombs/scripts/video/**` | Per-file blob SHAs not yet collected | Observer camera presets, smooth camera transitions, Cinema shot state | New `src/kupol-range/camera/` (proposed) | PATH FAMILY MAPPED |
| `games/atomic-bombs/scripts/fx/**`, `scripts/physics/**`, `scripts/world/**` | Per-file blob SHAs not yet collected | Educational visual event timeline and non-operational environment response; WebGL/Cesium implementation | New `src/kupol-range/effects/` (proposed) | PATH FAMILY MAPPED |
| `games/atomic-bombs/shaders/**` | Per-file blob SHAs not yet collected | Rewrite selected effects as WebGL-compatible GLSL/material stages and capability fallbacks | New `src/kupol-range/rendering/` (proposed) | PATH FAMILY MAPPED |
| `games/atomic-bombs/scripts/ui/**`, `scripts/tools/**` | Per-file blob SHAs not yet collected | Browser HUD, profile selection, pause, playback and Cinema controls | New `src/kupol-range/ui/` (proposed) | PATH FAMILY MAPPED |
| `games/atomic-bombs/data/**`, `data/profiles_v2/**` | Per-file blob SHAs not yet collected | Historical/educational display metadata and visual-only profile parameters; exclude operational employment data | New `src/kupol-range/data/` (proposed) | RIGHTS + DATA REVIEW REQUIRED |
| `games/atomic-bombs/scripts/audio/**`, `docs/v2/SOUND_SOURCES.md` | Per-file blob SHAs not yet collected | Browser audio controls and only individually cleared or newly synthesized sounds | New `src/kupol-range/audio/` (proposed) | NOT APPROVED pending per-file rights review |

### Legacy Kupol implementation boundary

The existing nuclear game core is on open PR #2 branch `feat/nuclear-stage2-core`, not on the current `main` tree. It is retained as compatibility/regression evidence only, not selected as the new visual architecture.

Verified PR #2 file blobs at head `9e66fcaf490bdd081fe4816af6aa5acbe4295173`:

- `src/nuclear/game.js`: `6acb98f8d8b5ecc6158f17ba770017b970681d15`
- `src/nuclear/session.js`: `ef9ef08f8c19b42b32e37b5509d3bab7d935e45b`
- `src/nuclear/units.js`: `e685fdc8eb8c653b2b8bad4e7bd4340966740729`
- `src/nuclear/ai.js`: `bfdc6c93c6c17ff0bf2de3b3cfe886f45f1806ab`

Those files describe a strategic launch/defence game loop. They are explicitly excluded from the source-based Atomic Bombs visual port. Their abstract data and test fixtures may be consulted only for compatibility checks; no operational targeting or weapon-employment mechanics are to be imported into the educational range.

### First implementation slice chosen

The first code port will be the non-operational viewer preference/state contract from `scripts/core/game.gd`: language, quality tier, time-of-day presentation, pause, playback speed, HUD visibility and visual comfort toggles. It will not import weapon selection, range, azimuth, launch commands, targeting, or physical-effect calculation logic.

Acceptance criteria for that later code stage:

1. Pure JavaScript module with immutable defaults and validated setters.
2. Deterministic serialization/restore with schema version.
3. Unit tests for valid values, invalid values, defaults and round-trip restore.
4. No Cesium dependency in the pure state module; renderer consumes its state separately.
5. Preserve upstream MIT notice if substantial source expression is adapted; otherwise record it as an independently authored behavioral reimplementation and retain the source reference for provenance.
6. No non-code assets copied.

This mapping is a planning artifact only. It does not claim the viewer-state module or any visual subsystem has been ported.


## Stage 3 — browser-native viewer state contract (2026-12-21)

**Source pin revalidated before implementation**

- Atomic Bombs upstream `main`: `7608d572675e5914dabf0e80f65ffc2593d24f78`.
- Selected source: `games/atomic-bombs/scripts/core/game.gd`; blob SHA `08a811fccf018a57a4b1c1d75b06c6bc7a510bf7`.
- Kupol feature parent: `4dc9cdbce4c3ef357d8e47fc207e49aeaa8fad2c`.

### Implemented browser module

- `src/kupol-range/core/viewer-state.js` defines immutable defaults and validated updates for language, quality, time-of-day presentation, pause, playback rate, HUD, film grain, high clouds and automatic quality.
- State serialization is versioned (`schemaVersion: 1`) and restore rejects malformed JSON, unknown schemas and incomplete/invalid fields.
- `src/kupol-range/core/viewer-state.test.mjs` covers defaults, immutability, update behavior, round-trip persistence, invalid inputs and exclusion of weapon/range/azimuth fields.
- The module is independent of Cesium so the renderer can consume the state without coupling persistence to the rendering engine.

### Source and license boundary

This module is an independently authored behavioral reimplementation of a narrow, non-operational viewer-preference contract. No GDScript, Godot scene, shader, model, texture, audio or other upstream asset is copied. The exact upstream source commit and blob SHA are recorded above and in the module header. No new third-party material was integrated; `THIRD_PARTY_NOTICES.md` is unchanged. The source code's MIT terms remain recorded in this inventory; the module does not claim that MIT applies to any upstream non-code asset.

### Stage status

Implementation and focused test source added. CI execution on this commit is required before this stage can be marked PASS. No Cesium UI wiring or full port is claimed.


## Stage 4 — strict persisted-state restoration (2026-12-22)

The previous CI run exposed one deterministic defect in the new viewer-state contract: `restoreViewerState()` delegated to the partial-overrides constructor, which filled missing persisted fields from defaults. This contradicted the documented complete-envelope requirement.

The restore path now validates that the payload is a plain object and contains every schema field before constructing the immutable state. Tests cover null/array payloads, incomplete payloads and unknown payload fields. The defaults-based constructor remains intentionally partial for new-state creation; only persisted-envelope restoration requires completeness.

No upstream source or assets were copied in this correction. The behavior reference remains Atomic Bombs upstream main `7608d572675e5914dabf0e80f65ffc2593d24f78`, source `games/atomic-bombs/scripts/core/game.gd`, blob `08a811fccf018a57a4b1c1d75b06c6bc7a510bf7`.

CI on the resulting commit is required before this correction is marked PASS.


## Stage 5 — browser-native Cesium observer camera controller (2026-12-24)

**Upstream main revalidated before the port**

- Atomic Bombs 3.4 main: `7608d572675e5914dabf0e80f65ffc2593d24f78`.
- `games/atomic-bombs/scripts/video/replay_camera.gd`: blob `cef96ac28d52187feb19a763fc64e3fa6ebf95ae`.
- `games/atomic-bombs/scripts/video/video_director.gd`: blob `41ecbc9d71cd80b7a50de8bc9df0f4c0cf07aabe`.
- `games/atomic-bombs/scripts/video/video_cameras.gd`: blob `ec4bf119565d91308c223001142350491d1ae2df`.

### Implemented Kupol module

- `src/kupol-range/camera/cesium-camera-controller.js` introduces three observer modes: `overview`, `free`, and `cinematic`.
- Overview and cinematic poses are injected by the browser application as Cesium-compatible world-coordinate camera presets; the module contains no fixed real-world site coordinates or target/weapon framing logic.
- Mode changes use Cesium `Camera.flyTo` with a fixed-duration smoothstep easing function, or `Camera.setView` for zero-duration transitions.
- Camera snapshots are versioned, immutable and JSON-compatible. They capture world position, direction, up vector, and supported perspective-frustum fields.
- Restore validates the entire snapshot envelope, cancels an active flight, restores the pose and lens values, and reapplies lens values when an animated flight completes.
- Free mode cancels camera flight and leaves the observer at the current pose.
- `src/kupol-range/camera/cesium-camera-controller.test.mjs` covers modes, transitions, snapshot/restore, lens restoration, validation and deterministic easing. The repository unit-test runner discovers `.test.mjs` files recursively under `src/`.

### Port boundary and rights

This is an independently authored browser/Cesium implementation informed by the recorded observer behavior only. No GDScript, Godot scene, shader, model, texture, audio or other upstream file was copied. The upstream camera code's target-anchor selection, overpressure framing, and operationally oriented subject selection are deliberately excluded. No third-party material is imported. The existing per-file asset review and the separation between the two upstream provenance chains remain in force.

**Stage status:** code and focused tests added; CI on the resulting feature SHA is required before PASS. The controller is not yet wired into the production Kupol page; application lifecycle/HUD integration is a later stage. No full camera-system port or release is claimed.


## Stage 6 — production Kupol observer-camera integration (2026-12-25)

**Upstream pin revalidated before this stage**

- Atomic Bombs 3.4 upstream `main`: `7608d572675e5914dabf0e80f65ffc2593d24f78`.
- `games/atomic-bombs/scripts/video/replay_camera.gd`: blob `cef96ac28d52187feb19a763fc64e3fa6ebf95ae`.
- `games/atomic-bombs/scripts/video/video_director.gd`: blob `41ecbc9d71cd80b7a50de8bc9df0f4c0cf07aabe`.
- `games/atomic-bombs/scripts/video/video_cameras.gd`: blob `ec4bf119565d91308c223001142350491d1ae2df`.

### Production integration

- `src/game/client/nuclear-range.js` now imports the browser-native `CesiumCameraController` and creates scene-relative observer presets for the selected educational scene.
- The production range panel exposes three camera modes: overview, cinematic and free. Mode changes operate on the actual Cesium Viewer camera; free mode cancels the current flight.
- Existing range framing now routes through the controller rather than calling `flyToBoundingSphere` directly. The mode selector remains authoritative for subsequent scene framing.
- New `src/kupol-range/camera/observer-presets.js` derives overview/cinematic poses from the selected scene centre and visual radius. It contains no fixed real-world site coordinates, target anchors or operational subject selection.
- `scripts/nuclear-range-browser-smoke.mjs` exercises all three modes against the production viewer and checks the QA probe's live controller mode.

### Verification and rights boundary

- Focused tests verify that both poses point at the selected scene, form an orthonormal view basis, are distinct and reject invalid inputs.
- No upstream GDScript, Godot scene, shader or non-code asset is copied. This is an independent JavaScript/Cesium adaptation of observer-mode behavior; the exact upstream commit and source blob SHAs are recorded above.
- No new material or audio is imported. Existing per-file asset restrictions remain unchanged; uncleared third-party content stays NOT PROVEN.

**Stage status:** implementation committed; focused and cross-platform CI must complete on this exact Kupol SHA before this stage is marked PASS. This is one completed integration slice, not the complete Atomic Bombs port or a release.


## Stage 7 — deterministic browser playback transport (2026-12-25)

**Upstream reference pinned before this stage:** `main` at `7608d572675e5914dabf0e80f65ffc2593d24f78`.

| Upstream behavior reference | Exact blob SHA | Kupol adaptation |
|---|---|---|
| `games/atomic-bombs/scripts/video/video_director.gd` | `41ecbc9d71cd80b7a50de8bc9df0f4c0cf07aabe` | Deterministic transport contract: pause, resume, bounded seek, rate and end-stop |
| `games/atomic-bombs/scripts/video/replay_camera.gd` | `cef96ac28d52187feb19a763fc64e3fa6ebf95ae` | Versioned immutable playback snapshot and validated restore |

Kupol implementation:
- `src/kupol-range/core/playback-timeline.js`
- `src/kupol-range/core/playback-timeline.test.mjs`

This stage adds a host-driven deterministic timeline primitive. It does not claim that the full Cinema director, camera replay, visual simulation clock, sound synchronization or production transport UI is integrated. The browser host must explicitly connect `advance(deltaSeconds)` to its animation loop and apply the returned time to visual state in a later stage.

No upstream code or non-code assets were copied. The new implementation is independently authored against the behavior inventory; no new license grant is inferred. No weapon, targeting, placement or operational data is represented.


## Stage 8 — Cesium volumetric playback integration (2026-12-26)

Upstream main pinned: `7608d572675e5914dabf0e80f65ffc2593d24f78`. Reviewed behavior references: `video_director.gd` blob `41ecbc9d71cd80b7a50de8bc9df0f4c0cf07aabe`; `replay_camera.gd` blob `cef96ac28d52187feb19a763fc64e3fa6ebf95ae`. Rights documents checked: `games/atomic-bombs/CREDITS_RU.md` (`77a60b34da2472e500c21b7dc42c227ed10ce31a`), `CREDITS.md` (`1dc62bc5cdccc24e035cb463ee950839b40c2a52`), `docs/v2/MATERIALS_V2.md` (`337d344dd73e67b48df7a8a3867c17cc8b9a7f60`), `docs/v2/SOUND_SOURCES.md` (`d078ed4b06071b23a1166c4c39f8bdc6006d20a6`), and `NOTICE.md` (`62897d35d3b7f097aef60f382f47d487be2fe850`).

The Cesium volumetric pass now takes its visual age from the deterministic browser timeline. The returned controller exposes pause, resume, bounded seek, rate selection and immutable snapshots. Seek/resume request a Cesium render and reset the frame-time anchor. Scope is the volumetric pass only: full range, camera, shockwave, sound and Cinema are not yet unified. No upstream code or non-code assets were copied; no sound/material files were added. Third-party rights remain governed by their individual source terms.


## Stage 9 — deterministic Cinema observer shot sequence (2026-12-28)

**Source ref checked before adaptation:** Atomic Bombs upstream `main` at `7608d572675e5914dabf0e80f65ffc2593d24f78`.

| Read-only behavior reference | Exact upstream blob SHA | Adaptation boundary |
|---|---|---|
| `games/atomic-bombs/scripts/video/video_director.gd` | `41ecbc9d71cd80b7a50de8bc9df0f4c0cf07aabe` | Deterministic selection of named observer shots from simulation time |
| `games/atomic-bombs/scripts/video/replay_camera.gd` | `cef96ac28d52187feb19a763fc64e3fa6ebf95ae` | Seek-safe, stateless shot sampling; no retained engine objects |
| `games/atomic-bombs/scripts/video/camera_model.gd` | `c2ab2bbd3c9d792c8546957bb035ccdd4f7e428e` | Time-addressable sequencing boundary only; optical exposure model is not ported in this stage |

Kupol files:
- `src/kupol-range/camera/cinema-shot-sequence.js`
- `src/kupol-range/camera/cinema-shot-sequence.test.mjs`

The module maps playback time to validated `overview`, `free` and `cinematic` observer modes, with deterministic smooth transition progress. It can sample the immutable playback snapshot directly, so pause and backward seek select the same shot for the same simulation time. The host still must connect the result to CesiumCameraController; this stage does not claim end-to-end Cinema UI integration or camera-path interpolation.

No upstream source code or non-code assets were copied. The adaptation is independently authored and contains no target coordinates, placement data or weapon-control behavior. No license grant for unreviewed upstream assets is inferred.


## Stage 10 — Cinema playback-to-camera binding (2026-12-28)

**Source ref checked before adaptation:** Atomic Bombs upstream `main` at `7608d572675e5914dabf0e80f65ffc2593d24f78`.

| Read-only behavior reference | Exact upstream blob SHA | Kupol adaptation |
|---|---|---|
| `games/atomic-bombs/scripts/video/video_director.gd` | `41ecbc9d71cd80b7a50de8bc9df0f4c0cf07aabe` | Drive observer shot changes from simulation-time snapshots |
| `games/atomic-bombs/scripts/video/replay_camera.gd` | `cef96ac28d52187feb19a763fc64e3fa6ebf95ae` | Restore the camera mode corresponding to a saved playback position |

Kupol implementation:
- `src/kupol-range/camera/cinema-playback-binding.js`
- `src/kupol-range/camera/cinema-playback-binding.test.mjs`

The binding connects the pure Cinema shot sequence to the Cesium camera controller and the deterministic playback timeline. Normal shot-boundary crossings use the shot's transition duration; discontinuous seek and snapshot restore snap immediately to the time-addressed observer mode, preventing a stale camera flight from continuing after a seek. The host owns the animation loop and calls `sync()` after each timeline advance; this stage does not claim that the production nuclear-range UI or every visual effect is already driven by the same timeline.

Focused tests cover normal advancement, shot-boundary changes, backward seek, seek within a shot, pre-roll, snapshot restore, reset and invalid collaborators. No upstream source code or non-code assets were copied; no MIT/CC BY permission is inferred for unreviewed content. No operational target, placement or weapon-use data is introduced.

**Stage status:** binding and focused tests committed; CI must pass on the resulting Kupol SHA. End-to-end UI wiring, camera path interpolation and unified effect/audio synchronization remain NOT PORTED.
