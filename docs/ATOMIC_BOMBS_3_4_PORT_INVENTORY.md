# Atomic Bombs 3.4 → Kupol: pinned port inventory

**Stage:** 1 — source inventory, revision pin and migration boundary  
**Status:** COMPLETE for inventory; implementation port remains NOT STARTED / NOT PROVEN.  
**Inventory date:** 2026-12-16 (Asia/Bangkok)

## Immutable upstream input

- Repository: https://github.com/Cryptopiy/Claude-Opus-5.5-Atomic-Bombs
- Branch observed: `main`
- Exact source commit: `7608d572675e5914dabf0e80f65ffc2593d24f78`
- Commit URL: https://github.com/Cryptopiy/Claude-Opus-5.5-Atomic-Bombs/commit/7608d572675e5914dabf0e80f65ffc2593d24f78
- Release represented by that commit: Atomic Bombs 3.4; project configuration identifies Godot 4.7.2.
- Recursive Git tree: 2,470 entries repository-wide, 2,323 under `games/atomic-bombs/`; tree response was complete (`truncated=false`).
- The SHA above is the required source pin for this inventory only. Before each later import, re-read upstream `main`, record its then-current commit SHA and the imported file blob SHA. Never silently float an import to a changed branch.

## Inventory by subsystem

Counts below are entries in the pinned `games/atomic-bombs/` tree; where noted they include Godot-generated `.uid` sidecars and are not counts of browser-ready modules.

| Upstream area | Tree entries | Kupol adaptation target | Import decision |
|---|---:|---|---|
| `scenes/` | 5 | Browser scene composition/state orchestration; no Godot scene runtime | Adapt structure and transitions |
| `scripts/core/` | 16 | JS simulation lifecycle, camera state, replay clock, preferences | Port behaviour selectively |
| `scripts/fx/` | 18 | Cesium entities + custom WebGL/GLSL effects | Port effect model, not GDScript |
| `scripts/physics/` | 2 | Bounded visual/environment response model | Port educational presentation only |
| `scripts/bombs/` | 2 | Historical display/profile catalogue | Validate data provenance before migration |
| `scripts/audio/` | 24 | Web Audio synthesis and licensed/owned cue routing | Rebuild system; no bulk audio copy |
| `scripts/city_v3/` | 56 | Procedural range composition, destruction state and camera paths | Adapt geometry/data to Cesium |
| `shaders/` | 96 | WebGL2-compatible GLSL / Cesium CustomShader or post-process | Rewrite and validate; Godot shader syntax is incompatible |
| `data/` | 30 | Validated visual profiles, layout and material parameters | Data-only migration after field-level review |
| `assets/range_v2/` | 1,261 | Potential visual source set | Individual provenance and licence gate required |
| `assets/audio/` | 651 | Potential sound source set | No bulk/standalone sample import; individual rights review |
| `assets/observatory/` | 15 | Observation UI/scene references | Individual asset review |
| `assets/forecourt/` | 11 | Environment references | Individual asset review |
| `docs/v2/` | 2 | Material and sound registers | Mandatory rights references |
| `docs/v3/` | 1 | City and score origin notes | Mandatory rights references |

### Representative pinned source files

All blob SHAs are from source commit `7608d572675e5914dabf0e80f65ffc2593d24f78`; these are references, not evidence that the files have been copied.

| Source path | Blob SHA | Kupol port responsibility |
|---|---|---|
| `games/atomic-bombs/project.godot` | `98b81858ec4913989d1f63a352378dd0d326481f` | Engine settings and feature inventory only |
| `games/atomic-bombs/scenes/main.tscn` | `7ddd2a38ad72a3b4d81495ab4273100821356458` | Main scene composition/state flow |
| `games/atomic-bombs/scripts/core/main.gd` | `f44a399f3ed87b2dbd4283b45aec4c2e732cbdb9` | Runtime orchestration |
| `games/atomic-bombs/scripts/core/player_camera.gd` | `116006353e9850742239fcdab809e321cd2623da` | Observation camera modes |
| `games/atomic-bombs/scripts/fx/explosion.gd` | `94d629381dff9e2c84e822b0ababe9abe47063c3` | Explosion presentation lifecycle |
| `games/atomic-bombs/scripts/fx/explosion_profile.gd` | `5e1bd7f8aeac020bbc2c73c3ae8261a76493efe7` | Visual-only profile timeline |
| `games/atomic-bombs/scripts/physics/blast_physics.gd` | `a9fff0690c5cc6130204accca67b634fb647cbea` | Non-operational environment response |
| `games/atomic-bombs/scripts/city_v3/salt_layout.gd` | `3a14a1df765f958c86828be81d01aacdf4e38f42` | Procedural range composition |
| `games/atomic-bombs/shaders/explosion_volume.gdshader` | `34304d885194ac58fd39231fd93cb95af1aa2f93` | Volumetric fireball shader rewrite |
| `games/atomic-bombs/shaders/shockwave.gdshader` | `8df68cbc7b39aec416e09f9595ea0d3213c42bc9` | Shockwave shader rewrite |
| `games/atomic-bombs/shaders/compute/vol_fields.glh` | `07b7ada083f16815fee91b07cb21bf8e7062d3a8` | Fireball field interpretation |
| `games/atomic-bombs/shaders/compute/vol_light.glh` | `925a2d237e62ac5d7b78f4063c026cc3601a4ee5` | Thermal/radiance response interpretation |
| `games/atomic-bombs/shaders/debris.gdshader` | `5c75e6c5d9958082ed1b04f00cf2cd1a11ef3167` | Debris rendering rewrite |
| `games/atomic-bombs/data/bombs.json` | `9375f87e786a872108919fb756c9d1f0fd7356e0` | Historical display catalogue |
| `games/atomic-bombs/data/damage_v2.json` | `4c2fac225e5c215cef1d4dd494423b8bfe539d85` | Visual damage-state data |
| `games/atomic-bombs/data/range_v2_layout.json` | `d9721a9adf341eed8e4109ddf446fc5b4c1d1c14` | Range layout data |
| `games/atomic-bombs/scripts/audio/sound_manager.gd` | `ac65dd5281e63a933dbff5747239810c0155dd22` | Web Audio system design reference only |

## Kupol-side migration boundaries

Existing browser-side modules identified in the feature branch include:

- `src/game/client/nuclear-range.js` — range UI and Cesium-facing composition.
- `src/game/client/nuclearBlastModel.js`, `nuclearEffects.js`, `nuclearVolumetrics.js`, `nuclearDamage.js`, `nuclearMaterials.js` — current visual/effect implementation to be evaluated and progressively replaced, not assumed equivalent to Atomic Bombs 3.4.
- `src/game/client/nuclearAudio.js` — existing audio integration; source rights are not cleared by its presence.
- `src/game/data/source-bomb-profiles.json` — legacy profile data, not presumed equivalent to the pinned upstream catalogue.
- `src/nuclear/` — existing game/session compatibility layer; retain only where regression tests demonstrate a dependency.

The port target is browser JavaScript, WebGL2/GLSL and Cesium. Godot scenes, GDScript, Godot shaders, Godot runtime binaries and the upstream Windows launcher are not browser deliverables. Do not import the upstream Windows runtime into web or Android builds.

## Required rights review and asset decision

The following pinned documents were read at the same source commit:

| Source document | Blob SHA | Result |
|---|---|---|
| `NOTICE.md` | `059c425e63c5ec764dc9b209cfa750d73b6bd287` | Third-party terms remain independent; no standalone third-party audio library right |
| `LICENSE` | `3ce8fc59b0bf5f80b816896bbeebe35d646a9b94` | Upstream code MIT |
| `LICENSE-ASSETS.md` | `c6d1da312866ccd9b92af4c2a35789bf13d2fa8d` | Original non-code assets CC BY 4.0; credit “Cryptopiy (github.com/Cryptopiy)” plus licence link |
| `games/atomic-bombs/NOTICE.md` | `62897d35d3b7f097aef60f382f47d487be2fe850` | Game-specific exception/credit index |
| `games/atomic-bombs/CREDITS_RU.md` | `77a60b34da2472e500c21b7dc42c227ed10ce31a` | Russian credits and engine/source declarations |
| `games/atomic-bombs/CREDITS.md` | `1dc62bc5cdccc24e035cb463ee950839b40c2a52` | English credits and engine/source declarations |
| `games/atomic-bombs/docs/v2/MATERIALS_V2.md` | `337d344dd73e67b48df7a8a3867c17cc8b9a7f60` | Material-by-material third-party attribution; listed CC0 sets retain their own provenance |
| `games/atomic-bombs/docs/v2/SOUND_SOURCES.md` | `d078ed4b06071b23a1166c4c39f8bdc6006d20a6` | Mixed owner, CC0, CC BY and Sonniss material; source-level mapping required |
| `games/atomic-bombs/docs/v3/ORIGINS.md` | `98832e3fb230bbb39ab8c5f633e0406fa866fc19` | City and music origins; review before any city/audio material import |

**Decision for this stage:** no upstream binary, model, texture, audio sample, music, scene file or Godot runtime was imported. Each third-party asset remains **NOT PROVEN** for Kupol integration until its exact source file, author, licence, terms and redistribution/use scope are verified. The legacy Kupol OGG files and legacy profile JSON are separately marked NOT PROVEN in `THIRD_PARTY_NOTICES.md`; the new upstream licence does not retroactively clear them.

## Next implementation sequence

1. Port the source-driven runtime/profile contract and deterministic timeline into a standalone JS module, with tests against a small, non-operational visual fixture. Keep historical yield/weapon-performance data out of new operational controls.
2. Port camera/replay/Cinema state and observation modes.
3. Port the fireball/shockwave/volumetric material model into Cesium/WebGL2, preserving mobile fallbacks.
4. Port environment response, dust/debris and scene composition.
5. Rebuild the permitted sound layer only after cue-by-cue rights clearance.
6. Replace the legacy presentation path, then run Browser/Cesium, Android emulator/Chrome and Windows regressions on the same candidate SHA.

No runtime port, browser QA, platform release or release gate is claimed PASS by this inventory document.
