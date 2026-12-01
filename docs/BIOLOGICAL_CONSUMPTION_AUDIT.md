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

Measured results will be recorded from CI, not inferred from intentions.
