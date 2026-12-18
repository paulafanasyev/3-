# Third-party notices and source provenance

## Atomic Bombs 3.4 — primary source for the nuclear-range rebuild

- Repository: https://github.com/Cryptopiy/Claude-Opus-5.5-Atomic-Bombs
- Audited upstream revision: `7608d572675e5914dabf0e80f65ffc2593d24f78` (upstream `main`, last revalidated 2026-12-16 Asia/Bangkok).
- Source inventory: 2,470 Git tree entries; 254 selected code/data/documentation files in the nuclear-range, city, effects, physics, audio and shader areas.
- Source project: `games/atomic-bombs/`, Godot 4.7.2.
- Code licence: MIT, upstream `LICENSE` (blob `3ce8fc59b0bf5f80b816896bbeebe35d646a9b94`). Retain copyright and licence notices in substantial code ports.
- Original non-code assets: CC BY 4.0, upstream `LICENSE-ASSETS.md` (blob `c6d1da312866ccd9b92af4c2a35789bf13d2fa8d`). Attribute as **“Cryptopiy (github.com/Cryptopiy)”** and link to https://creativecommons.org/licenses/by/4.0/.
- Exceptions: third-party resources retain their own licence terms. See upstream `NOTICE.md` (blob `059c425e63c5ec764dc9b209cfa750d73b6bd287`), `games/atomic-bombs/CREDITS_RU.md`, `games/atomic-bombs/docs/v2/MATERIALS_V2.md`, and `games/atomic-bombs/docs/v2/SOUND_SOURCES.md`. Do not treat the CC BY 4.0 statement as covering third-party resources.
- The upstream notice explicitly says third-party audio is included as part of its game and does not grant standalone sample-library rights. Do not redistribute third-party samples as a separate library.

### Pinned upstream files used for the port plan

The hashes below are Git blob SHAs at the audited upstream revision, not claims that these files have already been copied into Kupol.

| Upstream path | Blob SHA | Port area |
|---|---|---|
| `games/atomic-bombs/project.godot` | `98b81858ec4913989d1f63a352378dd0d326481f` | Engine/configuration reference |
| `games/atomic-bombs/scripts/core/main.gd` | `f44a399f3ed87b2dbd4283b45aec4c2e732cbdb9` | Application and scene flow |
| `games/atomic-bombs/scripts/fx/explosion.gd` | `94d629381dff9e2c84e822b0ababe9abe47063c3` | Explosion presentation |
| `games/atomic-bombs/scripts/fx/explosion_profile.gd` | `5e1bd7f8aeac020bbc2c73c3ae8261a76493efe7` | Visual profile interpretation and fireball maturity tracks |
| `games/atomic-bombs/shaders/compute/vol_fields.glh` | `07b7ada083f16815fee91b07cb21bf8e7062d3a8` | Fireball roughness plus convective-cell and soot-skin field port |
| `games/atomic-bombs/shaders/compute/vol_light.glh` | `925a2d237e62ac5d7b78f4063c026cc3601a4ee5` | Thermal-minimum knee and soot-aware fireball lighting reference |
| `games/atomic-bombs/shaders/compute/vol_params.glh` | `0c1196825da5ceca937d78dc68ad6854a4938972` | Meaning of fireball maturity controls reference |
| `games/atomic-bombs/scripts/physics/blast_physics.gd` | `a9fff0690c5cc6130204accca67b634fb647cbea` | Visual/environment response reference |
| `games/atomic-bombs/scripts/city_v3/salt_layout.gd` | `3a14a1df765f958c86828be81d01aacdf4e38f42` | Procedural environment reference |
| `games/atomic-bombs/scripts/audio/sound_manager.gd` | `ac65dd5281e63a933dbff5747239810c0155dd22` | Audio system reference; each source requires rights review |
| `games/atomic-bombs/shaders/explosion_volume.gdshader` | `34304d885194ac58fd39231fd93cb95af1aa2f93` | Volumetric shader port |
| `games/atomic-bombs/shaders/shockwave.gdshader` | `8df68cbc7b39aec416e09f9595ea0d3213c42bc9` | Shockwave shader port |
| `games/atomic-bombs/data/bombs.json` | `9375f87e786a872108919fb756c9d1f0fd7356e0` | Historical visual catalogue |
| `games/atomic-bombs/data/damage_v2.json` | `4c2fac225e5c215cef1d4dd494423b8bfe539d85` | Historical presentation data |
| `games/atomic-bombs/data/range_v2_layout.json` | `d9721a9adf341eed8e4109ddf446fc5b4c1d1c14` | Test-range layout reference |

### Kupol migration and rights status

- Kupol is a browser/Cesium application. Godot scenes, GDScript and Godot shaders must be adapted to native JavaScript/WebGL/Cesium; they are not directly executable in the browser build.
- The Cesium fireball adaptation re-expresses the pinned profile timelines and shader fields in JavaScript/GLSL: separate nuclear convective cells and soot lanes affect local temperature, radiance and fireball albedo, while the conventional/thermobaric display branch remains separate. The port uses the existing procedural WebGL noise basis rather than importing upstream noise textures. The Godot runtime files are not included.
- No upstream Godot project, runtime executable or full asset tree is copied by this port.
- Every future imported code file or asset must record its upstream path, pinned source commit, blob SHA, licence, author attribution, and integration status.
- Third-party models, images, textures, sounds and libraries are blocked from import until their individual terms and redistribution rights are verified. Unknown rights are **NOT PROVEN**, not PASS.
- Keep the rebuild educational and visual. Do not add operational targeting/deployment data or weapon-design instructions.

## Legacy Atomic Bombs-derived material already present in Kupol — NOT PROVEN against the new source

Earlier Kupol records identify the following existing files as derived from a different repository URL:
https://github.com/Prokopiy8247/Opus5-5-Atomic-Bombs

- `src/game/data/source-bomb-profiles.json`
- `public/audio/nuclear/` (20 front/tail OGG pairs)

The previous notice recorded an author-permission statement for reuse. That statement is retained as historical provenance only; this audit has not verified that the old repository, its permission, the present files and the new `Cryptopiy/Claude-Opus-5.5-Atomic-Bombs` revision are identical or covered by the same terms. Do not infer that the new repository's MIT/CC BY 4.0 licences retroactively clear these legacy files. Their exact source mapping and redistribution rights remain **NOT PROVEN** until reconciled file-by-file with the new pinned source and its asset notices.

The legacy visual port adapts its profile data to Cesium; the current source's Godot GDScript and Godot shaders are not embedded as a second game engine.

## God's Eye View — populated places

Source: https://github.com/bilawalsidhu/gods-eye-view  
Dataset: `src/data/local_data/natural_earth/populated_places.json`  
Upstream source: Natural Earth 10m populated places, pinned commit `ca96624a56bd078437bca8184e78163e5039ad19`.

The 7,342-place catalogue is included at `src/game/data/populated_places.json` for offline city search. Natural Earth data is public domain; provenance, source URL and SHA-256 are preserved in the JSON `meta` header. The search uses city names and coordinates from this dataset and does not call a geocoding service.


## Atomic Bombs 3.4 — Stage 2 runtime timeline port

- Kupol path: `src/game/client/atomicBombsTimeline.js` and its unit tests `src/game/client/atomicBombsTimeline.test.mjs`.
- Exact upstream source path: `games/atomic-bombs/scripts/fx/explosion_profile.gd`.
- Upstream source commit: `7608d572675e5914dabf0e80f65ffc2593d24f78` (upstream `main`, revalidated 2026-12-16 Asia/Bangkok).
- Upstream source blob SHA: `5e1bd7f8aeac020bbc2c73c3ae8261a76493efe7`.
- Licence: MIT; upstream `LICENSE` blob `3ce8fc59b0bf5f80b816896bbeebe35d646a9b94`. Copyright notice retained in the Kupol module header: **Copyright (c) 2026 Cryptopiy**.
- Attribution: **Cryptopiy (github.com/Cryptopiy)**; source URL: https://github.com/Cryptopiy/Claude-Opus-5.5-Atomic-Bombs/blob/7608d572675e5914dabf0e80f65ffc2593d24f78/games/atomic-bombs/scripts/fx/explosion_profile.gd
- Adaptation: independent JavaScript implementation of the absolute scene-time/keyframe sampling contract. No GDScript copied verbatim, no Godot runtime or scene included.
- Integrated material: code only; no non-code assets or third-party libraries imported.
- Integration status: standalone runtime contract and unit tests added; Cesium/UI integration **NOT PROVEN** pending later stages.
- Scope: normalized presentation-only channels in `[0,1]`. No yield, blast/thermal physics, pressure, radius, damage, targeting, placement or weapon-design data.


## Atomic Bombs 3.4 — Stage 3 deterministic playback controller

- Kupol files: `src/game/client/atomicBombsPlayback.js` and `src/game/client/atomicBombsPlayback.test.mjs`.
- Pinned upstream repository and source commit: https://github.com/Cryptopiy/Claude-Opus-5.5-Atomic-Bombs/commit/7608d572675e5914dabf0e80f65ffc2593d24f78
- Source branch: `main`; exact upstream commit SHA: `7608d572675e5914dabf0e80f65ffc2593d24f78`.
- Adaptation references:
  - `games/atomic-bombs/scripts/core/watch_clock.gd` — blob SHA `0450632f2c9d03260b537ea21667c1c5f490785e`.
  - `games/atomic-bombs/scripts/core/main.gd` — blob SHA `f44a399f3ed87b2dbd4283b45aec4c2e732cbdb9`.
- Licence: MIT, upstream `LICENSE` blob SHA `3ce8fc59b0bf5f80b816896bbeebe35d646a9b94`; copyright notice retained in the module header: **Copyright (c) 2026 Cryptopiy**.
- Attribution: **Cryptopiy (github.com/Cryptopiy)**. Source links above resolve to the pinned revision.
- Adaptation: pure JavaScript immutable state reducer for play/pause/replay, bounded seek, signed review rates, looping and Cinema mode. This re-expresses a presentation-clock contract; it does not copy GDScript verbatim, execute Godot, or import scenes, shaders, media or third-party dependencies.
- Integrated material: code only. No upstream non-code assets imported.
- Integration status: controller and unit tests committed; connection to the live Cesium scene, HUD controls and camera choreography remains **NOT PROVEN** pending the next integration stage.
- Scope: visual scene time only. No physical outputs, damage, yield, pressure, target or placement data.
