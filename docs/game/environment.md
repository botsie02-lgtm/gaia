# GAIA environment art bible — GD-001

Status: original prototype library for The First Throw. No production integration or authority changes. Based on main c47fde4; PR #61 is a proposed contract, not a branch dependency.

## Direction: quiet woodland, early settlement

Orthographic top-down ground with slightly elevated object silhouettes: rounded deciduous crowns, angular conifers, fractured stone and warm wooden construction. Muted, mossy middle values leave space for agents and effects; reserve amber for the hearth. No borrowed art, trademarks or textures. All artwork generated from original integer pixel designs in `src/game/environment/art.mjs`; proposed CC0-1.0 dedication for the original visual artwork, subject to repository owner approval. No third-party assets or font files. Generator/preview code remains under repository governance.

| Ramp | Representative colors | Use |
| --- | --- | --- |
| Woodland | #315a43 #3d6949 #4a8051 #77a866 | grass and canopy |
| Soil | #6f6549 #907451 #ac8a67 | paths and exposed ground |
| Sand | #c5ac7a #dac395 #9e865e | decorative banks |
| Stone | #49565a #6c777a #a3adb1 #cbd3cc | cracks and northwest facets |
| Water | #1f6170 #368899 #48a0b1 #8ac3c2 | depth, ripples, foam |
| Timber | #674835 #987052 #bd9361 #e0b979 | bark, grain, cut faces |
| Heat | #b54c38 #e78d4e #f5d77b | illustrative lit hearth |

Northwest light: upper-left highlights, southeast darker faces, compact dark ground shadows. No gradients, filtering, antialiasing or fractional native pixels. Avoid isolated bright noise; silhouettes take priority over detail. Texture stays away from tile edges. Objects/characters sort by ground contact y then stable ID in a future shared renderer; this fixture sorts by y, x and asset ID. Terrain first, floor, objects, effects and HUD later. No runtime resizing of production source pixels other than integer zoom. Compare 1x–4x; 2x is default for readability.

## Resolution decision (provisional)

16×16 vs 32×32 independently rasterized grass, dirt, sand and stone; preview shows 16 doubled and native 32 at equal apparent size. 16 fits the proposed 16×24 character and costs 256 pixels per tile vs 1024 (4×). At 1x the 16px motifs remain sparse; 32 permits finer noise but consumes four times the pixel area and invites more detailed sprites. Prefer 16 for GD-001 to preserve coherent scale and visual separation. No claim of a measured GPU advantage. Revisit with characters and effects in GD-002. The 32 examples are not upscaled copies; they use the same style with independently generated detail at native resolution.

## Inventory / atlas specification

Manifest schemaVersion 1, stable `environment/kebab-case` IDs, relative path (relative to manifest), frame rectangle, width/height, anchor, role, source and licence. Static frames have no action, direction or duration. Three RGBA8 PNGs, transparent unused cells, unfiltered source pixels. No runtime generation required.

| Atlas | Native dimensions | Frames |
| --- | --- | --- |
| terrain.png | 128×48 | 22: 3 each grass/dirt/sand/stone, 2 water, 8 shore |
| comparison.png | 128×32 | 4 original 32×32 comparison tiles |
| objects.png | 192×96 | 17: 11 natural/resource/hearth sprites, 6 structure modules |

Object designs: oak, pine (24×32), berry bush, fern, wildflowers, boulder, pebbles, log stack, stump, cold hearth, lit hearth (16×16). Structure kit (16×16): floor, horizontal wall, vertical wall, corner, doorway, roof. The corner is one orientation; additional rotations and roof join pieces are deferred. Tall object anchor (12,29), small (8,13), wildflowers (8,12), structure (8,15); ground and comparison (0,0). Coordinates are zero-based frame-local pixels. Foot anchors describe placement, not bounding boxes or collision. Floor is drawn at tile origin. Transparent frame padding is intentional.

### Transition grammar

Shore names identify land-facing side(s), not water-facing side. Eight orientations: N/E/S/W, NE/SE/SW/NW. Draw on a prototype water-edge cell with sand land band, darker wet sand, turquoise water and a restrained foam stripe. Matching corner/edge seam pixels are tested. Straight/convex rectangular shores only: concave islands, diagonal masks and arbitrary autotiling are future work. Water/land state cannot be derived from shore pixel coverage. No sand or stone terrain in current World model; these are decorative textures only. Do not infer resource mass, walkability, food availability, heat, construction or harvesting from sprite selection. `terrain-view` and `entity-view` mean candidate visual mapping for explicit World facts; `decorative` never asserts a fact. Even the hearth's lit state must come from authoritative state in production.

## Reproduce and inspect

From repository root (Node 22, no new packages):

```sh
node src/game/environment/generate.mjs
node --test tests/game/environment/*.test.mjs
npm test
npm run typecheck
npm run build
npm run dev
```

Open `/gd001/environment/index.html` on the Vite dev server. Preview is a static fixture, explicitly labelled PROTOTYPE — NOT SIMULATION. Manifest and atlas loads checked for version and image dimensions; missing image/ID uses magenta fallback. Integer zoom 1–4, anchor overlay, terrain comparison and complete catalogue. Default Vite production build does not bundle the independent HTML entry (shared wiring belongs to Architecture 2). Standalone browser verification was attempted with local Chromium but local HTTP navigation returned ERR_BLOCKED_BY_ADMINISTRATOR; do not claim a completed browser run. The domain-only strict TypeScript check and eight Node asset tests were executed locally; full repository checks use existing GitHub Actions because the local environment cannot resolve GitHub and Vite is unavailable locally. Domain tests are not wired into existing CI by design. Test coverage includes actual PNG decode and exact reproducibility, all frame bounds/non-overlap, anchors, opacity/palette, unique variants, IDs/source/licence, authority labels and matched shore seams.

## Integration gates

Architecture 2 review of palette, anchors, scale and CC0 declaration before adoption. No simulation imports or modifications. Production needs an approved detached presentation mapping, robust shared manifest validation, asset caching/fallback, stable sorting with character feet, concave shore masks, and integrated browser/CI tests. No animation, physical lighting, collision masks, actual terrain generation, or resource/structure authority is introduced.
