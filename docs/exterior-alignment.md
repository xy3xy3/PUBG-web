# Exterior alignment workbench

This branch is **not ready to replace the playable maps**. Its compact
playable builds and its full-scale terrain prototypes are deliberately separate.

## Order of work

1. Match north-up extents, coast and water connections, then road and bridge
   topology, relative positions of named points, and large-scale relief.
2. Load full-size terrain in cells, keep gameplay distances measured in
   metres, then validate the flight route, landing zones, shrink timing,
   travel, transport, and 100-player network and device budgets.
3. Only then do a separate video-backed pass for each named location. Compare
   an overhead view, approach view and a playable route from the same PC
   edition. Existing Bootcamp/port experiments are not part of this branch.

## Evidence and tolerances

- [Official overview: Erangel](https://www.pubg.com/en/game-info/maps/erangel) ·
  [official overview: Sanhok](https://www.pubg.com/en/game-info/maps/sanhok) ·
  [official map sizes](https://www.pubg.com/en/news/10878) ·
  [telemetry coordinates](https://documentation.pubg.com/en/telemetry-objects.html#location).
- [Erangel named marker table](https://pubg.gs/maps/erangel/tables/) and
  [Sanhok named marker table](https://pubg.gs/maps/sanhok/tables/) are secondary
  corroboration. Use 26 and 20 named centroids respectively. Auxiliary
  Sanhok markers aren't named towns. No exact live PC build is attributed to
  these published tables. Erangel's current-game anchor names are role-based
  correspondences, not translations, verified matches, or building comparisons.
- The reference points use the documented 8,160 and 4,080 m coordinate extents
  for normalization. Terrain prototypes use nominal 8,000 and 4,000 m edges.
  The run-time compact maps are still 900 m by 900 m.
- Coast outlines and primary road centerlines are estimates from north-up
  public overviews. Elevation, seabeds, river width and missing road geometry
  are authored estimates. None should be presented as original measurements.
  No source texture, collision mesh, height map, or video is bundled.
- Bridge approaches must be on dry banks with water underneath. Retain two
  Erangel landmasses and three Sanhok landmasses when counting terrain
  alone. Validate bidirectional vehicle, pedestrian/AI and water routes
  separately. Do not make a road by raising an entire riverbed.

Run `node --import tsx scripts/exterior-audit.ts` to measure the current
playable map: dry components are sampled from the shared ground function,
bridges are not counted as dry terrain, and marker differences are normalized
by map width. Numeric deltas are **not** a fidelity percentage.

The terrain prototype exposes 200 m tiles with up to 65² height samples each.
Shared LOD vertices match, and the tactical raster stays at most 960² instead
of allocating a pixel for every metre of an 8 km map. Tile samplers do not
imply that runtime streaming, road surfaces, placements, or match mechanics
have been integrated. Do not activate the prototype as a regular room.
