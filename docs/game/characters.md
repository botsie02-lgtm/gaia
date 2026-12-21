# GAIA character art and animation — GD001

Independent presentation prototype, baseline c47fde4 after PR #60.
Proposed GD001 architecture read at PR #61, 627f17f; no dependency on its merge.
The existing 14px observer tile/agent-square renderer and simulation are unchanged.

## Art language and asset inventory

Two original appearances, built from hand-specified pixel rectangles and palette indices:
River wanderer (cool blue-green tunic, cropped hair, light skin, earth belt) and
Ochre forager (warm clay tunic, scarf, tied/asymmetric hair, darker skin). Neither
appearance implies faction, capability, sex, physiology, inventory or social role.
Dark ink silhouettes, limited warm highlights, asymmetric hair, simple boots and
short tunics suit the proposed natural palette. Props are tiny visual cues, not
physical objects. North shows back of head; south face; east and west profiles
are intentionally mirrored. The generator composes legs, tunic, hair/face,
arm poses and props in a consistent order; palette and hair/scarf features are
appearance parameters. This investigates modular layering without requiring
separate runtime textures or claiming interchangeable clothing coverage. A later
layer atlas should preserve pose/anchor metadata and define occlusion and masks.

Two 128x480 indexed transparent PNGs, 16x24 frames, 160 frames per sheet,
320 total; 11 named clips, 44 directional sequences per appearance, 88 total.
The manifest has schemaVersion 1, pixel dimensions, ground anchor (8,23),
integer frame rectangles, positive durationMs, loop flags, direction, action
and status; appearance IDs, paths and provenance are explicit. Indexed PNG
uses a transparent palette index, lossless stored DEFLATE; no third-party
sprite sheets or external art. The project contribution is under repository
terms, with no separate third-party license. No font assets are committed.

| Clip | Frames/direction | Duration ms | Playback | Observer status |
|---|---:|---:|---|---|
| idle | 2 | 1000 | loop | fallback or committed idle |
| walk | 4 | 480 | loop | committed move |
| run | 4 | 320 | loop | unsupported prototype |
| sit | 3 | 1080 | hold | unsupported prototype |
| rest | 3 | 1350 | loop | committed rest |
| eat | 4 | 900 | hold | committed feed + receipt |
| drink | 4 | 900 | hold | committed drink + receipt |
| pickup | 4 | 680 | hold | unsupported prototype |
| carry | 4 | 480 | loop | committed move + actual cargo |
| aim | 3 | 780 | loop | unsupported prototype |
| throw | 5 | 700 | hold | unsupported prototype |

Run uses faster cadence and a larger front/back leg lift; profile gait uses
the same stride grammar as walking. Eating/drinking use contrasting props,
not literal food/material identification. The throw release pixel never
spawns a projectile. All frames share an anchor one pixel below the foot
baseline; a lifted foot does not change that ground reference. No automatic
sprite displacement, camera or physics interpolation.

## Resolution investigation

16x16 would reduce silhouette height and action/prop separation by eight pixels;
16x24 matches the proposed one-tile-width/taller-humanoid standard and is the
recommended first pass. A native 32x48 alternative would provide four times the
pixel budget at four times raw atlas area (256x960 per appearance), more detail
for hands, equipment and hair, but increases artwork and memory costs and needs
a consistent 32px terrain standard. No independently authored native 32x48 sheet
in this sprint; the gallery compares the actual 16x24 native drawing at 1x, 2x
(32x48 display), 3x and 4x. Use nearest-neighbour only. Contact-sheet inspection
of actual verified PNG frames: silhouettes and cool/warm distinction at 1x,
face and directional differences clearer at 2x, hand props/scarf visible at
3x–4x. This is qualitative review, not a user study. 1x small props remain hard
to distinguish, mirrored profiles and simple arm poses are intentional limits.

## Reusable player and authority boundary

Import `AnimationPlayer`, `validateManifest`, `directionFromDelta` and
`selectObservedClip` from src/game/characters/player.mjs. ES modules need no
dependencies. Validate the manifest, instantiate per displayed entity, select
appearance/action/direction, advance with presentation milliseconds, and
draw returned source rect with the anchor at the current presentation ground
point. No World imports, tick functions, RNG, event publishing, timers,
commands or physics callbacks in the player. Frame descriptors and detached
manifest are frozen. Same selection preserves time; changed resolved selection
or explicit restart resets it. Loop modulo total duration; one-shots hold the
last frame; reset returns default appearance/south/idle at time zero.
Direction is based on actual detached position delta (vertical wins ties),
retains previous direction when stationary. No intent vector is treated as
actual motion. No direction in Agent yet.

Observer integration must provide current completed tick and agent ID, actual
lastOutcome and detached cargo evidence. Use actual kind not requested:
forced rest despite requested movement maps to rest; stale, rejected,
missing or unsupported outcomes map to idle. Feed/drink require their receipt.
Harvest/deliver do not imply generic pickup. Carry is movement plus cargo
evidence, never proof of object ownership. The adapter trusts caller-provided
completed evidence; it does not authenticate receipts or consult World.
No action duration or success comes from playback. Caller must dedupe
one-shot triggers by world session, entity and tick/event identity and restart
only on new committed evidence. Reset player on session reset. No player
authority, direct executeAgentAction, inventory mutation or action events.
All gallery selections are explicitly prototype fixtures even for clips with
observer mappings. No knowledge-limited world projection is implemented.

Missing clip or direction -> directional idle, missing appearance -> first
appearance, invalid direction -> south. Invalid manifest fails closed; idle
must contain all four directions. Missing/wrong-size PNG -> gallery renders
a high-contrast placeholder; no successful activity is inferred.

## Reproduction and verification

```sh
node src/game/characters/generate.mjs
node --test tests/game/characters/*.test.mjs
npm test
npm run typecheck
npm run build
npm run dev
# open /gd001/characters/index.html
```

Generator deterministically recreates both PNGs and manifest; native Node 22
domain tests passed 10/10 on byte-for-byte Git blob-verified copies of
generator, player, test, manifest and PNGs. Independently decoded all 320
frames and compared actual atlas pixels to generator; tests cover geometry,
positive durations, all clip pose variations, ground contact, direction,
loop/one-shot timing, reset, fallback, receipt/intent separation and 10,000
presentation steps leaving a frozen detached completed-world fixture unchanged.
This is not a live World integration test. npm test only discovers root
simulation tests; Architecture 2 owns shared game-test/build wiring.
Root build typechecks TypeScript but the .mjs presentation files are exercised
by the domain tests rather than tsc. Standalone gallery is dev-only, not
included in current production build. Browser navigation was blocked by the
execution environment (ERR_BLOCKED_BY_ADMINISTRATOR); live gallery interaction
was not verified. Verified PNGs were visually reviewed via 1x–4x contact sheets
and manifest-timed walking/throwing GIFs, supplied separately in sprint report.
No accessibility conformance or performance benchmark claimed.

## Integration handoff

Architecture 2 to review art/style, common asset loader, session and outcome
projection adapters, stable foot-y sorting, integer zoom and gallery/test
wiring. Architecture 1 must approve movement scheduling, pickup ownership,
aim/throw/flight/impact and any skill events before prototype clips become
authority-backed. Continue art iteration on readable arms, stride and props
at 1x and independently draw a native 32x48 sample if that scale is selected.
