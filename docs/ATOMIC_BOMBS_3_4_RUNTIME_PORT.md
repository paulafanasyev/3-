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
