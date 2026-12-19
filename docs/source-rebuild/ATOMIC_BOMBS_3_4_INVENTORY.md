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
