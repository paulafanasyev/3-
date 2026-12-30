# Third-party notices

## Legacy Kupol material inventory — retained, not a new source import

### Atomic Bombs effects and audio referenced by earlier Kupol work

Historical source entry retained from the previous implementation:

- Repository: https://github.com/Prokopiy8247/Opus5-5-Atomic-Bombs
- Previously listed source paths: `assets/audio/samples/blast/` and `data/bombs.json`
- Previously listed destination paths: `public/audio/nuclear/` and `src/game/data/source-bomb-profiles.json`
- The project owner previously reported permission from that source author. This statement is not independent proof of permission and does not establish that these files originate from the current upstream repository below.
- Relationship to Cryptopiy's Atomic Bombs 3.4 repository: **NOT PROVEN**. Do not relabel, relicense, copy forward, or use this entry as evidence for the new rebuild.

### God's Eye View — populated places

- Source: https://github.com/bilawalsidhu/gods-eye-view
- Dataset: `src/data/local_data/natural_earth/populated_places.json`
- Previously recorded upstream commit: `ca96624a56bd078437bca8184e78163e5039ad19`
- Kupol destination: `src/game/data/populated_places.json`
- Natural Earth populated-place data is public domain; retain the dataset's own provenance metadata and digest.

## Current source-based rebuild: Atomic Bombs 3.4

- Upstream: https://github.com/Cryptopiy/Claude-Opus-5.5-Atomic-Bombs
- Upstream default branch: `main`
- Pinned upstream main commit at this audit: `7608d572675e5914dabf0e80f65ffc2593d24f78` (2026-12-14)
- Current audited behavioral reference: `games/atomic-bombs/scripts/core/comfort_preferences.gd`
- Exact source blob SHA: `d2359c6308124a31618c07cdfa23c4ef7aa579b2`
- Kupol adaptation: `src/kupol-range/core/comfort-preferences.js` and `src/kupol-range/core/comfort-preferences.test.mjs`
- Adaptation status: independently authored JavaScript behavior; no GDScript, Godot scene, shader, model, texture, image, or audio copied in this slice.

### License evidence checked

| Upstream file | Blob SHA | Finding |
|---|---|---|
| `LICENSE` | `3ce8fc59b0bf5f80b816896bbeebe35d646a9b94` | MIT applies to source code; retain copyright and permission notice in substantial copied portions. |
| `LICENSE-ASSETS.md` | `c6d1da312866ccd9b92af4c2a35789bf13d2fa8d` | Original non-code assets are declared CC BY 4.0; attribution: “Cryptopiy (github.com/Cryptopiy)” plus license link. Third-party assets are excluded and retain their own terms. |
| `NOTICE.md` | `059c425e63c5ec764dc9b209cfa750d73b6bd287` | Points to per-game credits, material and sound registers; explicitly distinguishes project code, original assets and third-party materials. |
| `games/atomic-bombs/CREDITS.md` | `1dc62bc5cdccc24e035cb463ee950839b40c2a52` | Identifies Godot 4.7.2, third-party texture/sound sources and per-game registers. |
| `games/atomic-bombs/CREDITS_RU.md` | `77a60b34da2472e500c21b7dc42c227ed10ce31a` | Russian credits; confirms third-party materials and sound sources. |
| `games/atomic-bombs/docs/v2/MATERIALS_V2.md` | `337d344dd73e67b48df7a8a3867c17cc8b9a7f60` | Identifies 38 unique material source sets and records CC0 material providers/authors; each actual file still needs path/hash matching. |
| `games/atomic-bombs/docs/v2/SOUND_SOURCES.md` | `d078ed4b06071b23a1166c4c39f8bdc6006d20a6` | Maps 91 sound layers and identifies OpenAIR CC BY 4.0, Freesound CC0, Sonniss bundle material, owner recordings and synthesis. No standalone sample-library redistribution right is granted. |
| `games/atomic-bombs/docs/v3/ORIGINS.md` | `98832e3fb230bbb39ab8c5f633e0406fa866fc19` | Describes authored procedural city/scene content, source texture reuse and original synthesized audio. |

### Integration gate

- No asset from the current Cryptopiy upstream was imported by the comfort-preferences slice.
- No third-party sound, impulse response, texture, model, music or scene is approved for Kupol merely because it is present under upstream `assets/`.
- Before any non-code import, record exact upstream path, source commit, blob SHA, provider/author, applicable license, attribution, destination path and clearance status. If a source manifest or license cannot be matched to the exact file, status is **NOT PROVEN** and integration is blocked.
- Do not copy or redistribute third-party audio as a standalone library. Do not ship upstream Godot/Windows runtime in Browser/Cesium builds.
- CC BY 4.0 attribution for any individually cleared original non-code asset: **Cryptopiy (github.com/Cryptopiy)** — https://creativecommons.org/licenses/by/4.0/.
- MIT notice for any substantial copied code must retain the upstream copyright and permission text. The current comfort module is independently authored and does not contain a copied MIT code block.

## Scope and safety

Kupol's rebuild is an educational visual simulation. It does not add real-world targeting/deployment data or instructions for weapon design, manufacture or practical use. The Cesium/WebGL implementation adapts behavior and rendering concepts; it does not execute Godot scenes or shaders in the browser.
