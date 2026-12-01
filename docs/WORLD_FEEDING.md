# Autonomous World feeding — Sprint 007

Main 5f807de, PRs #36–39 merged; verified combined CI
https://github.com/botsie02-lgtm/gaia/actions/runs/46564537837
375/375, no failures/skips, TypeScript and production build.

## Explicit opt-in

```ts
createWorld(42,{
  agentMode:'motivated',resourceMode:'physical',
  biology:{initial:{hunger:.95,thirst:0,fatigue:0,condition:1}},
  perceptionRange:2,tickDurationSeconds:60,
  feeding:{
    sources:[{x:27,y:16,materialId:'sucrose',foodProfileId:'sucrose-crystal-v1',
      massKg:8,temperatureC:25}],
    biologicalProfileId:'sucrose-digesting-omnivore-v1',
    doseKg:.125,digestiveCapacityKg:.5,hungerReliefPerKg:6.4,
  },
});
```

Scenario design: all existing agents are explicitly registered under the
configured eligible profile, with public permission to eat registered food
on the same passable tile. No individual ACL, diet variety or purity model.
Sources are distinct accessible positions within the food collection; water
may occupy the same tile but has a separate stable entity/owner ID.
Food allocation follows water and existing IDs. Stable IDs and positive
solid samples at specified temperature are appended at one-time physical
bootstrap; no live creation or replenishment. Source mass is a frozen
inventory-derived getter, exhausted sources remain visible. Food profile
and material identity must match the established catalog. Temperature is
a scenario label, not validated real-world edible temperature. Exact grid
1/1024 kg, no rounding. Fixed dose is all-or-nothing. Feeding-only registers
zero-capacity water bodies solely to reuse the same physiology authority;
turnover still requires drinking. No second physiology or matter store.

## Individual policy and authority

Observation copies visible source ID/position/profile/material/phase/available
kg, not the full registry or inventory. Memory validates and retains ordinary
bounded records, with at most one food priority entry within existing
navigation memory capacity. Observed depletion or absence supersedes stale
records. Known food uses the existing known-terrain BFS, shortest reachable
dose-sized eligible source, observed before remembered, then stable ID.
Own digestive free capacity, next feeding sequence and profile identity
are the only private feeding inputs. Capacity/mandatory rest block food;
unknown search may select existing bounded survey only after arbitration.
No food-directed movement counts as committed ingestion or hunger relief.

All observations precede stable-ID action execution. World authorizes
individual/source/profile/proximity; original feed sequence and current
inventory revision go to PhysicalConsumption.feed, which validates
registry, eligibility, capacity, mass and atomic operations. Earlier
individuals may have committed, so capture revision at resolution. Receipt
already applied hunger relief; never apply it again. Publish biology.fed
with actual receipt including movement IDs, owner IDs, reference energy,
physiology and hunger relief. Rejection emits no success or relief.
Direct executor calls do not advance elapsed physiology or adaptive
feedback. Tick order is feed/drink or other action, turnover if configured,
elapsed biology exactly once, actual adaptive feedback; exception after
tick begins latches failure, never replay partially committed tick.

Adaptive compatibility is additive: feed action and independent sequence
validation, optional feed feedback with target/sequence/actual relief.
Positive actual hunger relief clears food goal's streak; zero relief
commits matter but counts as unsuccessful biological progress, same as
zero-relief drinking. Direct feed uses existing direct consumption
retry bypass and zero penalty (not mandatory rest or capacity bypass).
No adaptive scoring, retry budgets or water source stamp algorithm
redesigned. Per-food source rejection stamps and food-specific discovery
reopening are not introduced: rejected feed follows existing food goal
failure budget, with direct eligible feed exempt as above. No hidden
resource coordinates. Disabled feeding leaves prior decisions/snapshots.

The legacy QA algorithms are scoped to prior configurations; nutrition
requires a separate observer as described in PHYSICAL_NUTRITION.md.
Only two compile-time counter index assertions change to accommodate the
additive action union, emitted runtime algorithm unchanged. New World
tests independently reconstruct sucrose sample lineage at actual adjacent
feed calls, verify exact paired state, reference metadata, no metabolic
credit and actual biological advancement. Do not use legacy material
audits as evidence of nutrition accounting. Existing authority, inventory
and discovery algorithm unchanged.

## Browser

Independent feeding checkbox, locks motivated/physical/biology when active.
Mixed checkbox scenarios start with both needs high. Gold food outline
(gray depleted); tile inspector shows actual source samples and profile,
individual inspector shows digestive samples/sequence/capacity, hunger
relief, reference energy and memory evidence. No automatic digestion,
metabolism, heat/work credit, healing, waste consolidation or death.

## Reproduction

```sh
npm ci
npx tsc -p tsconfig.sim.json
node --test tests/world-feeding.test.mjs
npm test
npm run typecheck
npm run build
```

CI emits GAIA_WORLD_FEED_DEMO, GAIA_WORLD_FEED_MIXED and
GAIA_WORLD_FEED_FAIL_STOP. Results require actual CI verification.
No full World restore or browser execution claim.
