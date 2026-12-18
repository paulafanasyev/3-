# Atomic Bombs 3.4 → Kupol: observation camera port

**Implementation:** source-based observation presets added to the active nuclear rebuild branch; browser verification pending on the new candidate SHA.  
**Upstream pin:** `Cryptopiy/Claude-Opus-5.5-Atomic-Bombs`, commit `7608d572675e5914dabf0e80f65ffc2593d24f78`.  
**Source file:** `games/atomic-bombs/scripts/core/player_camera.gd`, blob `116006353e9850742239fcdab809e321cd2623da`.

## Port boundary

The Godot observer camera combines mouse look, zoom, return poses, cinema/director angles and orbit movement. Kupol remains a Cesium browser application; the Godot camera node and input loop are not imported.

This increment ports the camera-state contract needed by the browser preview:

- **План** — a high, top-down overview of the selected preview location.
- **Наблюдение** — an oblique observer angle.
- **Киноракурс** — a lower, fixed artistic angle.
- **Вернуть** — restore the Cesium camera pose captured immediately before the first preset.

The adapter keeps Cesium API calls outside the pure state module. The module validates longitude/latitude, preset names and state transitions; it restores the saved pose when a location is cleared or the preview is destroyed. Selecting another city while a preset is active re-applies that preset at the new city.

## Scope restrictions

Preset heights and angles are camera-placement values only. They are not explosion dimensions, weapon-performance data, damage radii, targeting coordinates or physical predictions. This increment does not port the upstream blast-physics system, weapon-performance calculations, or Godot runtime.

## Verification

- Unit tests cover the initial state, invalid locations/presets, all named modes, captured-pose restore, city changes, location clearing and idempotent destruction.
- Chromium smoke checks the three actual Cesium camera positions and verifies that restore returns to the captured camera height.
- Android emulator and Windows release jobs still need to pass on the same candidate SHA before this stage is considered platform-verified.
