# Biological consumption reliability audit (Sprint 003)

Base babebf9. Read-only, separate diagnostics; no autonomous drinking in World at this baseline.
Run npm ci, npm test, npm run build. The new tests emit GAIA_MOTIVATED_AUDIT and GAIA_CONSUMPTION_AUDIT JSON.
Standalone paired snapshots are restored with existing APIs; World snapshots are reproduced, not restored.

The motivated audit counts desired raw urgency, selected arbitration goal, requested action and
lastOutcome separately. Rest classifications use actual receipt reasons cross-checked against pre-tick
energy/latch and post-tick energy. Actual move/harvest/delivery is checked against state transitions.
Physiology advancement is compared against the existing pure biology API using resolved activity;
this verifies integration/order, not independent physiological equations. Hunger/thirst never decrease
in this baseline. No condition-based death is modeled. All scenarios use a prefix of three generated
agents, no larger-population or runtime claims. No water sources or physical drinking are fabricated.

The consumption observer accepts an explicit registry of source, body-water and other owner IDs,
including empty owners. It independently compares snapshots, indexed views, registered ownership,
all catalog material masses, compensated sensible-energy sums, ordered whole/split identity changes,
revision/cursor, source depletion, body mass and clamped relief. Rejected requests must leave the
complete paired state identical. It accepts a receipt only alongside observed before/after state;
no receipt is reapplied. The caller is responsible for observing the actual executor result and supplying
live owner registry and adjacent boundaries with no other actions between. Registry membership is not
authorization, potability or proximity proof. Current standalone source IDs remain limited by production
API; the observer does not require unrelated owner IDs to follow those namespaces.
Relative aggregate tolerance 1e-12 for arbitrary material sums and sensible energy; grid fixture tests
assert exact per-material mass, exact individual movements and exact aggregate water deltas.
Large aggregate water quantities beyond safe grid summation are not validated by this audit.
No thermodynamics, metabolic energy, excretion or feeding model is implied.

## Acceptance checklist for autonomous drinking (not yet verified)

- [ ] Explicit finite potable liquid samples and registered source/body-water owners; water terrain alone is not supply.
- [ ] Only observed/remembered local opportunity and own biology influence goals; no hidden global water lookup.
- [ ] Validate reach, source identity, authorization, material/phase, capacity, exact mass and revision at execution.
- [ ] Resolve concurrent competition in stable order; one succeeds if stock is insufficient for both, loser has no relief.
- [ ] Commit mass/identity/ownership and physiological relief exactly once; no duplicate receipt application or stale replay.
- [ ] Distinguish drink intention, failed request, actual drink and actual relief (including zero relief with retained mass).
- [ ] Time advances once from actual activity; mandatory rest precedence and voluntary rest semantics remain explicit.
- [ ] Audit source depletion, body saturation, all material totals and sensible energy with explicit reservoirs.
- [ ] Keep empty owners registered; removal/transfer of body matter must not orphan/delete physical samples.
- [ ] Test zero sight, unknown/absent source, blocked route, stale memory, finite stock and no reachable water.
- [ ] Snapshot captures source/body owners, inventory revision/cursor and body sequence/physiology; deterministic reproduction.
- [ ] Verify legacy and ordinary knowledge policy regression; do not claim full-world restoration without its implementation.

## Existing audit assumptions to revise during integration

physical-audit.ts assumes wood/stone, solid samples, calibrated integer resource projections, no retired IDs,
cursor equals live count + 1, and only hub/deposit/agent/structure ownership. Extend material enumeration
and explicit registry (including water and body owners); separate physical kg from abstract prototype
cargo and need scores. Retired IDs from consolidation require explicit lineage/receipts, monotonic
allocation and non-reuse, not a contiguous live set. Identity audit needs operation-specific contracts:
split/transfer preserve source identity rules, combine retires inputs and creates new ID. Temperature
must remain accounted for; no averaging thermally distinct samples without an explicit physical model.
The existing diagnostic cargo-delta heuristic cannot infer drinking, voluntary rest or mixed actions;
use resolved receipts and verify against physical changes. Chemistry/metabolism require element/energy
reservoir accounting instead of unchanged per-material/sensible-energy assertions.

## Measured CI baseline (2026-12-01)

Combined main babebf9: [CI 45948566453](https://github.com/botsie02-lgtm/gaia/actions/runs/45948566453), 270/270 tests.
Audit commit 8ea5a20: [push CI 46542490276](https://github.com/botsie02-lgtm/gaia/actions/runs/46542490276)
and [PR CI 46542515565](https://github.com/botsie02-lgtm/gaia/actions/runs/46542515565):
277/277 passing in each, zero failures/skips, TypeScript and production build passed.
All four motivated report rows and standalone consumption fixture reports, including
complete snapshot SHA-256 digests, matched between the two jobs. Separate tests
compare full strings directly. No wall-clock data in reports.

### Motivated worlds

Three agents, physical resources, thermal disabled, event capacity 1; default
motivation and biology config. Counts are agent-ticks. Desired order W/F/R/G/E
(water/food/rest/gather/explore); selected adds N (none). All requests in this
matrix matched their actual kind; zero rejections, not a claim of universal
success. Mandatory rest can override desires and is checked against actual state.

| Seed | Ticks | Seconds/tick | Range/capacity | Desired W/F/R/G/E | Selected W/F/R/G/E/N | Desired != selected |
|---:|---:|---:|---|---|---|---:|
| 42 | 200 | 1 | 6/512 | 0/0/0/600/0 | 0/0/72/528/0/0 | 72 |
| 7 | 1000 | 300 | 2/32 | 2772/0/1/227/0 | 2318/0/486/151/45/0 | 537 |
| 12345 | 200 | 3600 | 6/64 | 579/0/5/16/0 | 503/0/78/19/0/0 | 79 |
| 2026 | 200 | 300 | 0/32 | 372/0/0/228/0 | 0/0/117/0/0/483 | 600 |

| Seed | Moves | Harvest actions | Delivery actions | Voluntary rest | Mandatory rest | Idle | Rejected | Harvest/delivery units | Last delivery tick | Max full run | Water-search moves |
|---:|---:|---:|---:|---:|---:|---:|---:|---|---:|---:|---:|
| 42 | 428 | 77 | 23 | 0 | 72 | 0 | 0 | 77/69 | 185 | 26 | 0 |
| 7 | 2475 | 30 | 9 | 54 | 432 | 0 | 0 | 30/27 | 78 | 927 | 2318 |
| 12345 | 517 | 5 | 0 | 6 | 72 | 0 | 0 | 5/0 | — | 193 | 503 |
| 2026 | 0 | 0 | 0 | 117 | 0 | 483 | 0 | 0/0 | — | 0 | 0 |

| Seed | Final mean hunger/thirst/fatigue/condition | Min condition | Final agents at zero | First zero tick | Zero-condition agent-ticks |
|---:|---|---:|---:|---:|---:|
| 42 | 0.002222/0.004444/0.004897/1.000000 | 1.000000 | 0 | — | 0 |
| 7 | 1.000000/1.000000/1.000000/0.000000 | 0.000000 | 3 | 356 | 1935 |
| 12345 | 1.000000/1.000000/1.000000/0.000000 | 0.000000 | 3 | 30 | 513 |
| 2026 | 0.666667/1.000000/0.155000/0.733125 | 0.733125 | 0 | — | 0 |

- Seed 7: 2,318 successful water-search moves, only 27 delivered units and
  last delivery at tick 78. Full-cargo interval reaches 927 ticks; 922 ticks
  without delivery at end. Search is not successful consumption. This is
  consistent with an unresolved high-urgency need interrupting work; it does
  not isolate navigation as the cause. Compare with matched duration/seed
  after real water availability is integrated; the present matrix varies
  multiple parameters, so it does not isolate causal effects of memory.
- Seed 12345: 503 water-search moves, zero deliveries, all three condition
  scores zero at end. Seed 7 also reaches zero in all agents. Condition zero
  is not death and does not veto activity; accelerated time is a diagnostic
  setting, not a physiological survival claim.
- Seed 2026: zero sight prevents search; 483 actual idle ticks and 117
  voluntary rests, despite desired water 372 times. No water target invented.
- No rejected World actions occurred in the four measured scenarios; standalone
  rejected consumption tests cover transaction rejection, not motivated World
  executor competition. Add a contested-source World fixture in integration.
- Seed 42 at 1 second/tick remained productive; mean thirst only .004444.
  No food goal selected in these scenarios. Hunger/condition do not recover.

### Standalone physical consumption

Two registered sources (hub:1, deposit:4), two body reservoirs (2 and 3),
one unrelated wood owner (structure:5). Initial water 1.25 kg (three samples
at 12, 42 and 25 C) and wood 2 kg. Body capacities .5 and .75 kg; relief
coefficients .5 and 2 per kg. Both start with thirst .75. Ten attempts,
four committed, six rejected. Rejected requests are duplicate sequences,
stale revision, reservoir capacity and insufficient source. Each rejected
boundary is byte-identical including cursors and physiology. Whole + partial
sample transfer is checked against independently reconstructed identities.

| Attempt | Actual status | Committed kg | Actual relief score | Source water kg left | Body water kg | Live samples | Step sensible-energy error J |
|---:|---|---:|---:|---:|---:|---:|---:|
| 1 | succeeded | 0.375 | 0.1875 | 0.875 | 0.375 | 5 | 4.656612873077393e-10 |
| 2 | rejected | 0 | 0 | 0.875 | 0.375 | 5 | 0 |
| 3 | rejected | 0 | 0 | 0.875 | 0.375 | 5 | 0 |
| 4 | rejected | 0 | 0 | 0.875 | 0.375 | 5 | 0 |
| 5 | succeeded | 0.125 | 0.0625 | 0.75 | 0.5 | 6 | -4.656612873077393e-10 |
| 6 | rejected | 0 | 0 | 0.75 | 0.5 | 6 | 0 |
| 7 | rejected | 0 | 0 | 0.75 | 0.5 | 6 | 0 |
| 8 | succeeded | 0.25 | 0.5 | 0.5 | 0.75 | 6 | 0 |
| 9 | succeeded | 0.5 | 0.25 | 0 | 1.25 | 6 | 0 |
| 10 | rejected | 0 | 0 | 0 | 1.25 | 6 | 0 |

Mass by material unchanged: wood 2 kg, water 1.25 kg,
stone/charcoal/ash zero; total 3.25 kg. Both sources exhausted
and all water retained in full body reservoirs. Final thirst scores .5 and 0.
Inventory revisions 0 -> 4, live samples
4 -> 6. Initial/final sensible energy
2577244.6249999995 J, max absolute per-attempt discrepancy
4.656612873077393e-10 J, final discrepancy 0 J
at aggregate precision. This is floating-point summation drift, not loss of
material or thermal energy. Temperature and phase are unchanged for each
transferred sample. The separate staged-rollback test uses an exhausted
sample cursor to force failure after a whole transfer is staged; all state
and allocation remain unchanged. Paired restoration preserves the sequence
and rejects replay; future full-world restore remains out of scope.

### Snapshot digests

- Seed 42: `9e358eeb02c062f461d39c4d4d20581a0dd5068788a3ba66766fccccda2cc1b1`
- Seed 7: `783465fb47f4668d4d096c2274c0b843065a357da6f9d6405900d029b941bde9`
- Seed 12345: `1837b92398211da7c1117eda8e22b9db3c31f7b4807288e9b0ab06f52355960f`
- Seed 2026: `3811a061f8b3591a6ecd879d69afc472c17fba4791adcd455e41b5e46e588492`
- Standalone consumption: `691a3e2a53eaadd1f4aeb8ee4d9da4e8300d2c41614dd723ca6227c3566dbfaa`

### Reproduce

```sh
npm ci
npx tsc -p tsconfig.sim.json
node --test tests/biological-consumption-audit.test.mjs
npm test
npm run build
```

The upcoming integration must run the acceptance checklist against actual World
drinking, including competition, unknown sources, failed authorization,
saturation and finite stock, with actual receipts. Keep independent audits,
do not freeze the current nonproductive outcome as a required policy result.

