# Atomic Bombs 3.4 — asset and source-rights audit for Kupol

**Audit date:** 2026-12-24  
**Upstream repository:** https://github.com/Cryptopiy/Claude-Opus-5.5-Atomic-Bombs  
**Pinned upstream main:** `7608d572675e5914dabf0e80f65ffc2593d24f78`  
**Kupol target:** `paulafanasyev/3-`, PR #13, branch `rebuild/atomic-bombs-source-inventory-2026-12-19`  
**Kupol main baseline:** `07823ed2e369a5121cd8e7722393fa0badf884c6`

This register is a gate, not a blanket approval. No upstream models, textures, audio, scenes, shaders, or GDScript were copied into Kupol by the source-rebuild work recorded here. Browser implementations must be independently adapted to JavaScript/WebGL/Cesium; Godot scenes and shaders do not execute in Cesium.

## License declarations verified at the pinned upstream SHA

| Path | Git blob SHA | Declaration / use |
|---|---|---|
| `LICENSE` | `3ce8fc59b0bf5f80b816896bbeebe35d646a9b94` | MIT; retain copyright and permission notice with substantial code adaptations |
| `games/atomic-bombs/LICENSE` | `3ce8fc59b0bf5f80b816896bbeebe35d646a9b94` | Same MIT code notice |
| `LICENSE-ASSETS.md` | `c6d1da312866ccd9b92af4c2a35789bf13d2fa8d` | Original non-code assets declared CC BY 4.0; attribution “Cryptopiy (github.com/Cryptopiy)” plus https://creativecommons.org/licenses/by/4.0/ |
| `games/atomic-bombs/LICENSE-ASSETS.md` | `c6d1da312866ccd9b92af4c2a35789bf13d2fa8d` | Same original-asset declaration; third-party exceptions remain under their own terms |
| `NOTICE.md` | `059c425e63c5ec764dc9b209cfa750d73b6bd287` | Points to game credits, materials and sound registers; warns that third-party audio is not licensed as a standalone sample library |
| `games/atomic-bombs/NOTICE.md` | `62897d35d3b7f097aef60f382f47d487be2fe850` | Game-specific notice and Godot/runtime dependencies |
| `games/atomic-bombs/CREDITS.md` | `1dc62bc5cdccc24e035cb463ee950839b40c2a52` | Godot 4.7.2; identifies authored content and third-party texture/sound use |
| `games/atomic-bombs/CREDITS_RU.md` | `77a60b34da2472e500c21b7dc42c227ed10ce31a` | Russian credits; identifies CC0 surfaces and mixed sound sources |
| `games/atomic-bombs/docs/v2/MATERIALS_V2.md` | `337d344dd73e67b48df7a8a3867c17cc8b9a7f60` | Individual ambientCG/Poly Haven surfaces listed as CC0 1.0; retain source/provider/author mapping |
| `games/atomic-bombs/docs/v2/SOUND_SOURCES.md` | `d078ed4b06071b23a1166c4c39f8bdc6006d20a6` | Mixed sources include OpenAIR CC BY 4.0, Canyon Soundings CC0, Freesound CC0, Sonniss bundle material, Articulated Sounds and owner recordings/synthesis |
| `games/atomic-bombs/docs/v3/ORIGINS.md` | `98832e3fb230bbb39ab8c5f633e0406fa866fc19` | V3 city/score origin statement; references project-authored geometry, shaders and synthesis, with older materials governed by v2 registers |
| `games/atomic-bombs/project.godot` | `98b81858ec4913989d1f63a352378dd0d326481f` | Declares project version 3.4.0 and Godot 4.7 / Forward Plus |

## Source inventory and planned browser adaptation

| Upstream path | Blob SHA at pinned main | Kupol treatment |
|---|---|---|
| `games/atomic-bombs/scenes/main.tscn` | `7ddd2a38ad72a3b4d81495ab4273100821356458` | Scene composition reference only; NOT PORTED |
| `games/atomic-bombs/data/range_v2_layout.json` | `d9721a9adf341eed8e4109ddf446fc5b4c1d1c14` | Range composition data; inspect fields and provenance before adapting; NOT PORTED |
| `games/atomic-bombs/scripts/core/player_camera.gd` | `116006353e9850742239fcdab809e321cd2623da` | Camera behavior reference; NOT PORTED |
| `games/atomic-bombs/scripts/video/video_director.gd` | `41ecbc9d71cd80b7a50de8bc9df0f4c0cf07aabe` | Shot/director and replay behavior reference; NOT PORTED |
| `games/atomic-bombs/scripts/video/replay_camera.gd` | `cef96ac28d52187feb19a763fc64e3fa6ebf95ae` | Camera snapshot/restore behavior reference; NOT PORTED |
| `games/atomic-bombs/scripts/video/video_cameras.gd` | `ec4bf119565d91308c223001142350491d1ae2df` | View taxonomy and framing behavior reference; NOT PORTED |
| `games/atomic-bombs/scripts/video/camera_model.gd` | `c2ab2bbd3c9d792c8546957bb035ccdd4f7e428e` | Exposure model reference; NOT PORTED |

The camera source contains cinematic ground, town, target, glass, bridge, rail, airfield, tower, map, low/orbit and split views; director and player-camera controls are distinct. This is an inventory of viewing behavior only. Kupol must not reproduce operational targeting or weapon-use functionality.

## Asset integration register

| Asset family / proposed destination | Source path or register | License basis | Status |
|---|---|---|---|
| Original project models and scene art | `games/atomic-bombs/assets/**`, game credits | CC BY 4.0 only where positively established as original; required Cryptopiy attribution | NOT PROVEN per-file; do not copy |
| Poly Haven / ambientCG surfaces | `games/atomic-bombs/docs/v2/MATERIALS_V2.md` and individual source manifests | Listed entries CC0 1.0 | NOT IMPORTED; source-to-file and exact texture hashes required |
| OpenAIR impulse responses | `games/atomic-bombs/docs/v2/SOUND_SOURCES.md` | CC BY 4.0; author and source attribution required | NOT IMPORTED; no audio redistribution until exact file mapping and terms checked |
| Canyon Soundings | Same sound register | CC0 1.0 as declared by upstream | NOT IMPORTED; exact selected-file mapping required |
| Freesound entries | Same sound register | Declared CC0 1.0 in upstream manifest | NOT IMPORTED; verify each recording's actual source/license metadata |
| Sonniss GDC composites | Same sound register | Bundle-specific terms, not CC0/CC BY by default | NOT PROVEN for Kupol redistribution; do not copy |
| Articulated Sounds / ElevenLabs recordings | Same sound register and `docs/v3/ORIGINS.md` | Source-specific recording/service terms | NOT PROVEN for Kupol redistribution; do not copy |
| Owner recordings and generated synthesis | `docs/v2/SOUND_SOURCES.md`, `docs/v3/ORIGINS.md` | Ownership/creation claim in upstream credits | NOT IMPORTED; exact file mapping and rights confirmation still required |

Third-party audio must not be repackaged or redistributed as a standalone library. The preferred new Kupol sound implementation is original synthesis or newly cleared material with a per-file notice.

## Required attribution if original non-code assets are later approved

**Cryptopiy (github.com/Cryptopiy)**  
Original assets licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).

This attribution does not cover third-party assets listed in upstream notices and credits.

## Existing Kupol notice separation

The existing root `THIRD_PARTY_NOTICES.md` describes a different legacy source repository (`Prokopiy8247/Opus5-5-Atomic-Bombs`) and a separate claimed permission for legacy audio. That notice is not evidence of rights to assets in `Cryptopiy/Claude-Opus-5.5-Atomic-Bombs`. Keep the two provenance chains separate; do not infer that one permission applies to the other source.

## Release gate

- [x] Read upstream root/game MIT and asset-license declarations.
- [x] Read root/game notices and English/Russian credits.
- [x] Read v2 materials and sound registers and v3 origins.
- [x] Pin exact upstream main SHA and relevant source blob SHAs.
- [x] Confirm no new upstream assets are imported by this audit.
- [ ] Per-file asset/source mapping for any future imported model, texture, image, audio or scene content.
- [ ] Confirm any needed third-party permissions and attribution before distribution.
- [ ] Update `THIRD_PARTY_NOTICES.md` only when a specific cleared asset/dependency is actually integrated.

Unknown or unverified rights remain **NOT PROVEN** and block distribution of the affected material.
