# Riftfall client asset inventory

This is a provenance record, **not a project license**. The lobby helmet has
a noncommercial restriction and the existing audio sprite lacks a license
record. Do not infer permission to reuse the whole bundle from individual
CC0 components or from a successful hash check.

## Runtime media

Paths below are relative to `apps/client`.

| Files | Source and status |
| --- | --- |
| `public/art/*.{jpg,webp}` | Poly Haven, CC0. Includes two locally baked tree atlases and tone-mapped panoramas. Per-asset links and conversion notes: `public/art/LICENSE.md`. |
| `public/lobby/pilot.glb` | Damaged Helmet by theblueturtle_ (CC BY-NC 4.0); ctxwing conversion (CC BY 4.0). **Noncommercial**. Full attribution and source: `public/lobby/CREDITS.md`. |
| `public/lobby/peak.jpg` | Unsplash License. Source link: `public/lobby/CREDITS.md`. |
| `public/lobby/{br,foundry,sanhok,tdm,training}.jpg` | Local map captures via `scripts/capture-maps.mjs`, including the environment materials above. |
| `public/kits/*.webp` | In-engine kit previews; see `scripts/capture-kits.mjs`. |
| `src/art/inventory-pilot.webp`, `src/art/inventory-pilot-f.webp` | Original WebGL renders of the two in-game Pilot models (procedural faces, fitted field wear and Outfit gear). Each 1680×1400 atlas holds a base and nine depth-masked layers in 336×700 cells. Rebuild both with `node scripts/capture-characters.mjs` after any model or gear change; see `src/inventoryCharacter.ts`. |
| `src/shots.mp3` | **License unverified**. `scripts/pack-shots.py` names a local `gun_sound_v2.zip`; the archive, creator and redistribution permission are not established by this repository. Obtain permission or replace before redistribution. Runtime-generated cues in `docs/field-audio.md` do not establish rights to this older recording. |
| `@fontsource/{anton,barlow,barlow-condensed}` | Latin WOFF/WOFF2 at weights 400, 600 and 700 respectively, SIL OFL 1.1. Package notices included in the release. |

Also embedded in code, not separate media files: the converted Kenney
Modular Buildings geometry (CC0 1.0, `docs/haven-shop.md`), Lucide icons
(ISC and MIT portions) and procedural visuals and sounds. No third-party
license is assigned here to project-generated material. This inventory
does not purport to audit application code or its full dependency tree.

## Verification

From the repo root after installing locked dependencies:

- `node --import tsx scripts/assets.ts` checks the sorted SHA-256 list in
  `docs/assets.sha256` against client media and the six font binaries.
- After reviewing provenance and updating this file, run
  `node --import tsx scripts/assets.ts --write` to refresh the list.
  Review the diff rather than automatically trusting new files.
- `pnpm build` checks both the sources and the media emitted by Vite,
  then includes the inventory, attribution records and package license
  texts at `/ASSET-NOTICES.txt`. The checks detect binary drift, not
  authorship or permission. Inline data, generated code and arbitrary
  file types outside the media filter in `scripts/assets.ts` are excluded.
