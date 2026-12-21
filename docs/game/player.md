# GD-001 — Player Experience: The First Throw

Status: isolated presentation prototype, proposed command contract. Architecture 1 has not approved real player control. Based on main c47fde4 and the unmerged GD-001 proposal in PR #61. No simulation, observer, shared config, dependency or other domain edits.

## Run

From the repository root with Node 22.12+:

```sh
npm ci
npm run dev
```

Open `/gd001/player/index.html` on the dev server (not the default observer). The default production build does not bundle this separate dev-only page. The page visibly says **PROTOTYPE — NOT SIMULATION**; all actors/objects are `fixture:` identifiers. Artwork is original procedural Canvas rectangles, provisional palette, no external assets or runtime dependencies. Grid 40×26, native tile 16 pixels, 640×416 backing canvas, integer camera zoom 1–4. CSS scales responsively; pointer conversions account for CSS scaling. Pan is deliberately free (can move off-map); C recovers the actor. Fixture terrain is decorative except for simple water/grid checks. It is not imported from the real World.

### Controls

Focus the canvas by clicking or tabbing. WASD/arrows: cardinal movement, or cardinal aim while aiming. Q: cycle stable visible targets; left click: select an entity or object; E: pickup selected stone within one Manhattan tile, one held stone maximum; G: drop carried stone; F: start aim, then F or left click to release; Escape: cancel aim. Pointer hover sets aim direction; no throw on drag or cancelled pointer. IJKL: pan; right/middle/Shift-left drag: pan; wheel or +/−: zoom (wheel anchors at cursor); T: track selection/toggle; C: follow actor; X: unsupported interaction; R: reset. Visible buttons give keyboard-accessible alternatives; focus loss cancels unsubmitted aim and clears held keys. No browser key repeat, no multi-command movement from aliases, no interception of typing or Tab. Input uses KeyboardEvent.code; remapping API accepts a replacement binding map and clears input. A configurable rebinding UI, locale/layout labels, conflict checking, touch movement and gamepad support are deferred.

## Module boundaries

- `core.mjs`: JSDoc-discriminated Command, Intent, Outcome, geometry/targeting, closed FixtureTransport. Checked with strict TypeScript in the domain-only tsconfig; ES modules run natively in browsers and Node. No `src/sim` imports, World reference, executor, inventory, history, RNG or skill API.
- `input.mjs`: pure held key map, one short-tap latch, most-recent held direction, deduplication, pointer gesture/capture cancellation, focus clearing, replaceable bindings. A short tap survives to the next sample; multiple taps between samples coalesce, not a physical input replay. Key release never generates action. Only the focused canvas consumes movement and one-shot keys.
- `preview.mjs`: browser wiring, selection/target prompt, camera, aim state and read-only Canvas rendering. Timer samples input every 125 ms, submits at most one movement per sample and drains the accepted command queue in order. Rendering only reads snapshots. Browser timers and arrival order may differ across sessions; deterministic guarantee is for the same ordered inputs/logical samples, not real-time playback. Held movement may resume after release/cancel if still held. Escape cancels aim before submission, not an already issued request. Reset clears held state, target, tracking, aim and fixture trail, advances session and rejects pending old requests. IDs are scoped to one controller lifetime; no globally unique network session yet.

## Proposed command and outcomes

```ts
// JSDoc types in core.mjs are the actual checked declarations.
type Intent = {
  schemaVersion: 1; sessionId: string; actorId: string;
  requestId: string; sequence: number; command: Command;
};
// Command is a discriminated union: move(cardinal direction), pickup/drop/interact(targetId),
// throw(targetId, normalized direction). Aim and cancel are local presentation state.
```

Request ID is sessionId + ':' + positive safe sequence. Accepted sequence must increase; replays or out-of-order envelopes reject, even after logs evict. FIFO resolves accepted requests. Queue cap 128; intent and outcome logs retain newest 256 records each, not a durable history. Snapshots and accepted commands are detached, frozen; fixture outcomes have `authority:'none'` always. `pending` means queued only; `rejected` is invalid/unavailable; `unsupported` means authority unavailable; `fixture-applied` means demonstration changed fixture only. `committed` is a **separate proposed** outcome with simulation authority, tick and event ID. The fixture has no API to construct it. The display shows pending and terminal statuses correlated by sequence within session. Reset returns rejections for invalidated pending requests and clears the previous log. No success feedback for rejected/unsupported requests. The dashed throw line depicts a simple five-tile endpoint search, not real velocity, ballistic trajectory, collision, impact, force, damage or energy.

## Required Architecture 1 contracts (not approved)

1. Supply a controller-issued world session and actor authorization, scoped stable entity/sample/owner IDs and request IDs, ordered input commands, validation at an explicit logical-tick boundary and idempotent rejection of stale/duplicate requests. Define queue bounds, arbitration with AI/needs/mandatory rest, action budget, collision and adjacency. A player must not directly change position or call executeAgentAction outside World. Define cancellation of pending requests and reset/restore semantics.
2. Give the presentation detached player-observation DTOs with session/tick/sequence, knowledge-limited entity visibility and explicit unknown/last-seen status; never send the global observer map to player mode. Server/World validates requests even if the UI shows an eligible target. Selection and camera are local only, never ownership. Real movement feedback comes from resolved action, not input direction or interpolation.
3. Pickup/drop requires an authoritative target identity/owner registry, reach, amount, phase, capacity, exclusive ownership and atomic revision-checked transfers; preserve sample IDs or documented splits and actual mass/temperature. Projectiles require an explicit owner while in flight and atomic release/landing transfer. No parallel cargo accounting. Reject before any mutation on stale state, invalid target, full capacity, failed transaction or unsupported action. Define recovery/rollback and real terrain interactions.
4. Throwing requires a modeled launch direction, velocity/energy, tick-based flight, gravity/contact/impact model, ownership through landing, and physical mass/energy accounting. No projectile implementation is supplied. Committed release and committed impact may be separate outcomes; define correlated request, tick, projectile ID and event ID, exactly-once event emission after successful authority changes. Presentation may interpolate from these outcomes, never infer a commit from a visual arc.
5. Skills: an approved throwing-practice rule must consume actual successful authoritative outcome evidence (define eligible release/impact and success separately), dedupe by event/request/session and ensure at most one award per eligible action. Rejected, unsupported, cancelled, duplicate, aim-only, fixture and failed actions give zero practice. No fabricated gathering or throwing XP. Decide whether misses award legitimate practice as a separate scientific/game rule, not presentation logic.

## Verification commands

```sh
npm test
npm run typecheck
npm run build
npx --no-install tsc -p tests/game/player/tsconfig.json
node --test tests/game/player/*.test.mjs
# Additional real-World isolation check, after npm test:
node --test tests/game/player/authority-integration.mjs
```

The original CI runs npm test and npm run build (which includes the exact tsc --noEmit command used by typecheck); it does not discover nested game tests. Domain typecheck and 19 tests were run locally on Node 22.16 and TS 5.8.3. Tests cover geometry, targeting, normalized aim, nonmutating pending, FIFO, duplicate/order/session/actor validation, reset, interaction, frozen evidence, focus, key aliases/taps, pointer cancellation, rebinding and bounded replay. The isolation unit test checks a frozen detached authority sentinel and verifies the player sources have no simulation imports/executor calls. The additional actual-World snapshot test requires a compiled repository and is supplied for Architecture review; not run in the local environment because GitHub cloning/DNS is unavailable. CI separately verifies the existing simulation suite; it does not execute this additional test. No claim of an approved real player adapter.

Headless Chromium in-memory smoke passed keyboard and pointer movement/selection/pickup/drop/aim/throw/cancellation, focus loss, tracking/pan/zoom, unsupported/rejected feedback, reset, 320px overflow check, and zero page errors. Direct local URL navigation was blocked by administrator policy; smoke used the exact HTML and local JS bodies concatenated as an inline module (only imports/exports removed). Vite dev URL integration and manual visual/assistive technology testing remain unverified. No browser performance, projectile physics or accessibility conformance claims.
