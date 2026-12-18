# Nuclear test range rebuild — source of truth and migration plan

Status: source inventory completed; implementation not yet migrated.
Primary source: https://github.com/Cryptopiy/Claude-Opus-5.5-Atomic-Bombs
Source ref: main (inspect and pin the exact source commit before each import).

## Scope

Use the Atomic Bombs Godot project as the authoritative source for the rebuilt nuclear test-range experience in Kupol. Port and adapt the complete relevant implementation rather than layering another visual patch over the existing renderer.

Relevant source areas identified in the upstream repository:
- `games/atomic-bombs/project.godot` and `scenes/`: project configuration and scene entry points.
- `scripts/core/`, `scripts/fx/`, `scripts/physics/`, `scripts/bombs/`, `scripts/audio/`: runtime, effects, simulation presentation, bomb catalogue and audio integration.
- `scripts/city_v3/`: authored procedural environment and destruction presentation.
- `shaders/` including volumetric, explosion, shockwave, terrain and range shaders.
- `data/bombs.json`, `data/profiles_v2/`, `data/damage_v2.json`, `data/range_v2_layout.json`, `assets/range_v2/`: visual profiles, range content and supporting data.
- `docs/v2/`, `docs/v3/`, `CREDITS_RU.md`, `NOTICE.md`, `LICENSE-ASSETS.md`: provenance and integration constraints.

The upstream repository contains 2,470 Git tree entries. It is a complete Godot game, not a drop-in browser module. Kupol remains a web/Cesium application, so Godot scenes, GDScript, shaders, data and assets must be ported/adapted to the existing JavaScript/Cesium architecture. Do not claim a direct engine import.

## License and attribution gates

- Upstream code: MIT. Preserve the copyright and license notice in redistributed substantial code.
- Original non-code assets: CC BY 4.0. Preserve attribution to “Cryptopiy (github.com/Cryptopiy)” and link to CC BY 4.0.
- Third-party assets retain their own terms; inspect `NOTICE.md`, game credits, material register and sound-source register before importing any asset.
- Third-party audio is explicitly not licensed for standalone redistribution as a sample library. Do not copy source audio stems or package them as a library. Only integrate individual materials after confirming their permitted use and retaining required credits.
- Include upstream `NOTICE.md`, relevant credits and a Kupol third-party notice update with any imported material.
- Do not import the bundled Windows runtime or Godot executable into the web build.

## Rebuild sequence

1. Inventory and pin the upstream source commit; map source modules to Kupol equivalents and classify assets by license.
2. Replace the current nuclear-range visual/runtime layer with a coherent port: scene composition, camera, blast presentation, shockwave, volumetrics, debris/dust, terrain response, soundscape and replay controls.
3. Port and validate the historical scenario catalogue and visual-only profiles, preserving source attribution and uncertainty labels. Keep this as educational visualization; do not add operational targeting or weapon-design functionality.
4. Rebuild the test polygon environment and its observation/cinema controls for the browser/Cesium target. Preserve the main Kupol map and game state boundaries.
5. Add deterministic unit tests and browser regression tests; run Android emulator/Chrome QA, desktop Chromium/Cesium and Windows regression.
6. Verify all release gates on one final SHA, inspect artifacts and metadata, then follow the existing release workflow. No merge or release before all gates pass.

## Acceptance gates

- No silent substitution of unverified or unlicensed assets.
- No broken or missing source attribution.
- No regression to the main Cesium map, Android Chrome, Windows build or existing game flows.
- Browser visuals and interactions are verified by actual browser QA; static code review alone is not PASS.
- Every CI failure, cancellation, skip or missing run is reported with exact status; unknown causes remain NOT PROVEN.
