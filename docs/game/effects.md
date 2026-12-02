# GD-001 — Visual effects

Status: independent presentation prototype. Based on c47fde4; no dependency
on PR #61 merging or on other specialist branches. Original procedural artwork,
authored for GAIA; no external assets, engine, simulation imports or generated
PNG asset dependency. Asset namespace: effects/<kind>; schema v1 is the
manager's named effect vocabulary, not a sprite atlas. Canvas marks are drawn
at integer native pixels; the gallery is 640 × 320 with pixelated CSS scaling.
Integration should use integer camera zoom and ground-contact anchors.

## Inventory

| Effect | Implementation | Authority boundary |
| --- | --- | --- |
| water | scattered surface glints | no fluid motion/volume |
| splash | short ballistic-looking droplets | no displaced water |
| dust | expanding soil marks | no particles of conserved matter |
| rain | scattered falling streaks | no weather, precipitation or moisture |
| fire | warm flickering pixels | no ignition, fuel consumption or heat |
| ember | rising warm pinpoints | no combustion products |
| smoke | drifting expanding gray marks | no gas, opacity/visibility authority |
| projectile | stone silhouette, illustrative lifted arc | no flight, collision or damage |
| impact | separate fragment burst | no collision or fracture |
| light | stepped translucent tint | no irradiance, heat or visibility |
| shadow | stepped ground silhouette | no occlusion solver |
| field | pale cross-shaped marks | speculative visual study, no spell |
| distortion | offset bands | speculative visual study, no physical manipulation |

The gallery deliberately separates impact and projectile fixtures. The two
abstract studies do not establish magic types, abilities, energy accounts or
rules. They are original visual experiments only. Palette follows the proposed
earthy GD-001 standards; no claim of completed art direction. Shadows are
painted as overlays, not resolved against geometry; no shader or engine.
No global file, existing renderer, simulation, configuration or CI changes.

## API and lifecycle

Native ES modules under src/game/effects. manager.mjs is platform independent;
canvas.mjs is a pure drawing consumer; gallery.mjs is the only DOM controller.
Call reset(worldSessionId, lastEventId=0) on attachment, regeneration, restore
or seek with a NEW unique presentation session ID. Use prototype: prefix for
fixture sessions. Start at the current retained ledger tail (nextEventId - 1)
when attaching to an existing world, not ID zero unless the ledger is empty.
Reset clears particles, cursor, visual PRNG, time and allocation budget.
Never reset to an old session ID while old deliveries may remain in flight.

Advance a monotonic presentation time in milliseconds; independent of world
ticks, modeled seconds and physics. Invalid/negative/backward time throws.
emit(kind, origin, end?) is a low-level visual primitive for preview and
authorized presentation adapters; it never commits anything. It returns
the number of admitted marks, zero for invalid or budget-limited requests.
Coordinates are detached presentation pixels, bounded to +/-1e6. Do not feed
World references; project tile positions to screen/scene pixels before
admission. frame() makes detached drawing records, and drawEffects(ctx, frame)
restores the incoming canvas state even if drawing fails.
interpolatePoint(a,b,t) returns a new clamped linear interpolation for future
read-only trajectory snapshots; it cannot change the supplied points.
The prototype projectile arc is invented visually and must NOT replace real
trajectory samples when Architecture 1 establishes them.

Quality limits low 96, medium 256, high 512 simultaneous marks; reduced motion
caps at 32, suppresses water/rain/smoke/ember animation and uses stationary
250 ms cues for remaining kinds. Density 0 disables and clears; 0..1 scales
future burst counts (positive density admits at least one eligible mark).
Changing reduced motion clears existing animation. Decreasing quality
truncates active marks. Other density changes affect new marks only.
Admission drops excess marks rather than queueing them. At each distinct
advance timestamp, admission budget is at most capacity; repeated calls
at the same timestamp cannot replenish it. All particles expire within
1500 ms. Space O(capacity), per-frame work O(capacity), per-emit work
O(admitted marks), no persistent event set. The gallery clamps real frame
delta to 100ms and pauses its presentation clock; it still redraws when paused.
No claim of allocation-free rendering, GPU timing, device-wide frame rate or
production optimization.

## Event-to-effect boundary

A privileged presentation adapter must supply detached data, respecting
observer vs player visibility and event-time positions:

```js
manager.ingest({
  worldSessionId: 'observer:session-3',
  eventId: 41,
  observedAtMs: 120, // same presentation clock, original live delivery
  outcome: 'committed',
  kind: 'resource.harvested',
  position: {x: 80, y: 96},
});
```

The existing EventLedger supplies eventId, tick, kind, actor/target and
details, but NOT world session ID, presentation receipt time, outcome status
or guaranteed event-time positions. A trusted controller must establish these
fields from a known committed event and permitted projection. Never fabricate
positions from later entity locations, or turn a pending intent/rejected
request into a success. Do not mark old retained events as fresh. If position
is unavailable, omit it; the manager rejects emission. For unobserved
events pass an ignored placeholder with the same sequence ID only if the
adapter is authorized to expose that sequence; do not leak observer data into
player presentation. This is an integration contract, not a live ledger
subscription or a security boundary.

Only resource.harvested, stockpile.delivered and structure.built map to a
generic dust cue (no terrain inference). Other kinds, including hearth fuel,
biology, projectile and magic, are unsupported. An explicit committed status
is required; pending/rejected/unsupported statuses are ignored. Foreign
sessions or invalid event IDs do not move the cursor; IDs at/below cursor
are duplicates. A forward gap clears existing effects, skips the first
post-gap event and advances the cursor to that ID. Controller must discard
the rest of any stale backlog, resetting to its tail if necessary; the next
fresh contiguous event may emit. A valid contiguous ID is consumed even if
payload is invalid, expired (>1000ms since original live delivery), unsupported
or budget-limited. No late retries or replay effects. Feed the complete
ordered sequence (or use a controller-owned contiguous authorized stream);
filtering IDs without accounting for gaps is invalid. No simulation history
writes, RNG calls, skill changes or state feedback.

## Standalone gallery and verification

Run npm run dev then /gd001/effects/index.html. Quality, density, reduced
motion (initial OS preference and changes), pause/resume and reset are
native accessible controls. Persistent PROTOTYPE — NOT SIMULATION label.
The default Vite production entry does not build this independent page.
Architecture 2 owns common shell and build/test wiring later.

Domain command: node --test tests/game/effects/*.test.mjs
Syntax checks: node --check src/game/effects/manager.mjs (also canvas.mjs,
gallery.mjs). Existing npm test does not discover nested domain tests.
Ten domain tests passed on Node 22.16.0 in a local mirror whose Git blob hashes
were checked against the branch, including all 13 kinds, expiry, capacity,
reduced motion, reset, gaps, duplicate/rejected/expired/unsupported events,
invalid inputs, interpolation, deterministic fixtures and Canvas state.
Native mjs modules are runtime tested, not TypeScript-checked by the global
tsconfig. Existing CI runs npm test and npm run build (which includes tsc
--noEmit); a separate npm run typecheck invocation is not available in
unchanged CI. No new CI or dependencies added.

## Measured evidence

Browser: Chromium 144.0.7559.96, Linux x86_64 Debian 13, AMD EPYC 9V74
(container exposes 5 logical CPUs), headless with --disable-gpu,
1280x1000 CSS viewport, DPR 1. Localhost navigation blocked by environment,
so browser verification used a network-free inline fixture assembled from
the four hash-matched branch files, preserving module scopes via closures.
The Vite route/import resolution itself was not browser-verified.
No page errors during the fixture run. Captured normal (183/512 active)
and reduced-motion (9/32 active) gallery screenshots; supplied with handover.
Default gallery sampled 186/256 active marks; first 30-frame CPU submit
mean 0.86ms (peak 143 at that sample).

Stress benchmark: native Canvas 2D 640x320, each quality at density 1,
720 iterations at synthetic 16.667ms presentation intervals, first 120
discarded, 20 attempted mixed-kind bursts per iteration, clear + draw
all admitted marks. performance.now measures synchronous manager, frame
allocation and Canvas command submission, not raster/GPU completion.
The following single-run values are descriptive, not device guarantees:

| Quality | Measured frames | Mean / peak active marks | Mean ms | P95 ms |
| --- | ---: | ---: | ---: | ---: |
| low | 600 | 96 / 96 | 0.055 | 0.10 |
| medium | 600 | 256 / 256 | 0.101 | 0.20 |
| high | 600 | 512 / 512 | 0.189 | 0.30 |

Reproduce in a browser module context (import manager.mjs and canvas.mjs):
```js
const c = document.createElement('canvas'); c.width=640; c.height=320;
const ctx=c.getContext('2d');
for (const quality of ['low','medium','high']) {
  const m=new EffectManager({quality}); m.reset('benchmark');
  const times=[]; let sum=0,peak=0;
  for (let i=0;i<720;i++) {
    const start=performance.now(); m.advance(i*16.667);
    for (let j=0;j<20;j++) m.emit(KINDS[(i+j)%KINDS.length],
      {x:40+(j*29)%550,y:35+(j*13)%240},{x:500,y:200});
    ctx.clearRect(0,0,640,320); drawEffects(ctx,m.frame());
    const elapsed=performance.now()-start;
    if(i>=120){times.push(elapsed);sum+=m.size;peak=Math.max(peak,m.size);}
  }
  times.sort((a,b)=>a-b);
  console.log(quality,sum/times.length,peak,
    times.reduce((a,b)=>a+b,0)/times.length,times[Math.floor(times.length*.95)]);
}
```

Future work: refine water surface boundaries, rain distribution per region,
lighting compositing and actual trajectory snapshots; integrate only approved
read-only event/projection contracts. No physics, magic, weather, damage,
visibility or heat authority in this sprint.
