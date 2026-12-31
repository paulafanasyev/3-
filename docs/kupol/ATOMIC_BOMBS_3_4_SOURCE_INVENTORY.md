# Atomic Bombs 3.4 — source inventory slice 01

**Upstream repository:** https://github.com/Cryptopiy/Claude-Opus-5.5-Atomic-Bombs  
**Upstream ref:** `main`  
**Pinned upstream commit:** `7608d572675e5914dabf0e80f65ffc2593d24f78`  
**Commit date:** 2026-12-14  
**Godot version declared by upstream:** 4.7.2  
**Inventory method:** Git tree at the pinned commit; the SHA values below are Git blob SHAs, not SHA-256 file digests.

This is a bounded inventory of the scene entry point and the first runtime, camera, visual-effect, physics, and range-composition source slice. It is not a claim that the entire 2,470-entry upstream tree has been ported or cleared for asset reuse.

## Scene composition

| Upstream path | Blob SHA | Kupol adaptation target | Status |
|---|---|---|---|
| `games/atomic-bombs/scenes/main.tscn` | `7ddd2a38ad72a3b4d81495ab4273100821356458` | Browser-native test-range composition and lifecycle; map scene nodes to Cesium entities, primitives, and application state | INVENTORIED; NOT PORTED |

## Runtime and observer camera

| Upstream path | Blob SHA | Kupol adaptation target | Status |
|---|---|---|---|
| `games/atomic-bombs/scripts/core/args.gd` | `4d31d990a50c3ee3c40c109e391d5bcf3db5960d` | Validated browser launch/configuration contract | INVENTORIED |
| `games/atomic-bombs/scripts/core/comfort_preferences.gd` | `d2359c6308124a31618c07cdfa23c4ef7aa579b2` | `src/kupol-range/core/comfort-preferences.js` | ADAPTED; focused tests exist |
| `games/atomic-bombs/scripts/core/first_watch.gd` | `073d975071a20811e9150a04275059a35d28050f` | First-run observation and guided introduction state | INVENTORIED |
| `games/atomic-bombs/scripts/core/game.gd` | `08a811fccf018a57a4b1c1d75b06c6bc7a510bf7` | Browser simulation orchestration and deterministic lifecycle | INVENTORIED |
| `games/atomic-bombs/scripts/core/main.gd` | `f44a399f3ed87b2dbd4283b45aec4c2e732cbdb9` | Browser application composition; no Godot scene execution | INVENTORIED |
| `games/atomic-bombs/scripts/core/player_camera.gd` | `116006353e9850742239fcdab809e321cd2623da` | Cesium observer controller and camera-mode contract | INVENTORIED; existing Kupol camera work is compatibility/reference only |
| `games/atomic-bombs/scripts/core/room_cues.gd` | `f611acc7a943ccc185599869fc52d7166bf809d3` | Browser-native observation cues and accessible UI feedback | INVENTORIED |
| `games/atomic-bombs/scripts/core/watch_clock.gd` | `0450632f2c9d03260b537ea21667c1c5f490785e` | Deterministic playback clock, pause and bounded seek | INVENTORIED; existing timeline work is compatibility/reference only |

## Visual effects and environment response

| Upstream path | Blob SHA | Kupol adaptation target | Status |
|---|---|---|---|
| `games/atomic-bombs/scripts/fx/explosion_profile.gd` | `5e1bd7f8aeac020bbc2c73c3ae8261a76493efe7` | Educational visual profile schema for browser/WebGL effects; no real-world operational calculations | INVENTORIED |
| `games/atomic-bombs/scripts/physics/blast_physics.gd` | `a9fff0690c5cc6130204accca67b634fb647cbea` | Review only for safe, non-operational visual timing/shape concepts; no weapon-performance or damage-prediction port | INVENTORIED; scope-limited |
| `games/atomic-bombs/scripts/world/ceiling_dust.gd` | `bebc246a841b3b04fa9d6195e566d2d0a61d8718` | Browser particle/dust presentation | INVENTORIED |
| `games/atomic-bombs/scripts/world/range_objects.gd` | `c474ba206e9ec92dc33011577c07bbe77c64ffbd` | Abstract educational range props and visual state | INVENTORIED |
| `games/atomic-bombs/scripts/world/range_v2/range_v2.gd` | `40b451611254dcbeaf350a04fd968bee37d44928` | Range composition adapter | INVENTORIED |
| `games/atomic-bombs/scripts/world/range_v2/rv2_approach.gd` | `4d5b24d53aaff6f24419f12083104181466c7159` | Non-operational scene staging and observation sequence | INVENTORIED |
| `games/atomic-bombs/scripts/world/range_v2/rv2_batch.gd` | `4385e1257060acf40087989ddc2c48777daab712` | Batch lifecycle for abstract visual objects | INVENTORIED |
| `games/atomic-bombs/scripts/world/range_v2/rv2_catalog.gd` | `62acaf643825bff17923accf3886946637ed82a1` | Browser profile/catalog data model | INVENTORIED |
| `games/atomic-bombs/scripts/world/range_v2/rv2_fx.gd` | `237c0994303c1e2ba7ed848088362dd73d2c63e2` | WebGL/Cesium effect orchestration | INVENTORIED |
| `games/atomic-bombs/scripts/world/range_v2/rv2_layout.gd` | `388caf3b81f6140c79167aa77b3a9200a7e641e9` | Abstract range layout and scene grouping | INVENTORIED |
| `games/atomic-bombs/scripts/world/range_v2/rv2_remains.gd` | `fd65347bd9f31b1d4c9322205bf217dc12de0400` | Non-operational aftermath/prop state visuals | INVENTORIED |
| `games/atomic-bombs/scripts/world/range_v2/rv2_street.gd` | `8c8c592c829fd125c3ecb2606bb666a83f90b1cd` | Abstract street and environment composition | INVENTORIED |
| `games/atomic-bombs/scripts/world/range_v2/rv2_thermal.gd` | `6bd20e0ea455b576f755888485dbab65e5ccfd96` | Stylized thermal-light presentation only | INVENTORIED |

## Camera/replay source group

| Upstream path | Blob SHA | Kupol adaptation target | Status |
|---|---|---|---|
| `games/atomic-bombs/scripts/video/camera_model.gd` | `c2ab2bbd3c9d792c8546957bb035ccdd4f7e428e` | Browser camera preset data | INVENTORIED |
| `games/atomic-bombs/scripts/video/replay_camera.gd` | `cef96ac28d52187feb19a763fc64e3fa6ebf95ae` | Replay/Cinema camera timeline adapter | INVENTORIED |
| `games/atomic-bombs/scripts/video/video_cameras.gd` | `ec4bf119565d91308c223001142350491d1ae2df` | Browser camera registry and mode selection | INVENTORIED |

## Rights and port rules

- Upstream code is declared MIT in the upstream license register. If substantial code is copied later, retain the applicable copyright and permission notices. This inventory itself copies no source implementation.
- Non-code assets may be used only after exact path-to-provider/license matching under upstream `LICENSE-ASSETS.md`, `NOTICE.md`, game credits, `docs/v2/MATERIALS_V2.md`, `docs/v2/SOUND_SOURCES.md`, and related origin records.
- No models, textures, images, audio, music, Godot scenes, or shaders are imported by this inventory slice. Asset rights remain individually gated; uncertain entries are **NOT PROVEN**.
- Godot scenes and shaders are not executable in browser Cesium. Port behavior and visual concepts to JavaScript/WebGL/Cesium; do not embed Godot or its Windows runtime in the web build.
- Keep the experience educational and visual. Exclude real-world targeting/deployment data and instructions for weapon design, manufacture, or practical use.

## Next source-based slice

Inspect and adapt the safe visual orchestration contract around `explosion_profile.gd`, `rv2_fx.gd`, and `rv2_thermal.gd` into a browser-native effect descriptor and lifecycle. Before any source code or asset reuse, inspect the exact files and their referenced dependencies at the pinned upstream commit. This inventory does not establish a completed visual-effects port.
