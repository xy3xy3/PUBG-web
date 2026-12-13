# Haven roadside shop

Follow the road through Haven, then look north at the western pair of
buildings. The single-storey cottage at map coordinates **x = −207, z = −203**
has a green tiled roof and two striped window awnings. Its original 11 × 9
floor plan, three item anchors, five window openings and sliding door (2077)
belong to the same BR map as before. Only its roof, paint and façade trim
differ. No other house, collision geometry or item placement is substituted.

## Asset provenance and conversion

[Kenney](https://kenney.nl/assets/modular-buildings) released **Modular
Buildings 2.1** under [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/).
The [author's OpenGameArt upload](https://opengameart.org/content/modular-buildings)
and its included License.txt identify Kenney and the same dedication.
Source archive: kenney_modular-buildings.zip, SHA-256
`47e1614686b4c0fe55190e88b22ff2b8b10935edf61f37f478a9b6a99477edc6`.

Only two indexed meshes under `Models/GLB format/` are used:

| Input | Original size | Triangles | Local use |
| --- | ---: | ---: | --- |
| roof-gable.glb | 3,624 B | 20 | One gable, fitted to the shared roof steps |
| roof-flat-awning-c.glb | 7,044 B | 56 | Two awnings on solid lintels above the front openings |

The baked data in `apps/client/src/scene/havenKit.ts` contains 40 unique
positions and 76 triangles before instancing. To reproduce the conversion,
read each GLB's indexed POSITION triangles in order, round coordinates to
four decimal places and weld equal positions in first-use order. Preserve
the original winding. Separate the awning's three palette columns and group
the gable by end, underside, slope and fascia. The runtime adapter recomputes
flat normals after fitting the vertices to the building, replaces the palette
UVs with the district's materials, and appends the result to its existing
batches. It narrows the awning's rear block to a fixing strip and adds a
short cloth hem above the lintel. The flat ridge cap ends at the last tread.
There is no external asset request, runtime GLB decoder, copy of the ZIP,
third-party texture, or prebuilt closed house in the client.

## Cost on this plot

The converted arrays take 1,832 bytes of TypeScript before bundling. The
main batches keep the roof and awning silhouettes; the hem and fastening
strip share the existing close-detail pass. Counting actual static batch
geometry on this plot versus 054ebd4 (excluding the unchanged moving door):

| Scope | Main vertices, before → after | With close detail, before → after |
| --- | ---: | ---: |
| Roof | 352 → 84 | 544 → 84 |
| Both front windows, including trim | 144 → 372 | 960 → 816 |
| Whole building | 2,520 → 2,480 | 6,616 → 6,012 |

Static triangles fall from 1,292 to 1,212 in the main batches and from
3,336 to 2,956 including close detail. The plot still uses the same five
main and three close material batches. These are geometry counts, not a
frame-rate claim. The tests in `apps/client/test/homes.test.ts` sample the
visible pitch against the physical roof and check the six openings.
