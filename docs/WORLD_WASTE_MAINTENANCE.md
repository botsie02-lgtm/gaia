# World waste-water maintenance — Sprint 009

Verified combined main ba5d552 (PRs #45–49), CI 46783240500:
479/479, zero failures, cancellations or skips, TypeScript and build.

## Explicit opt-in

Requires physical drinking, biology, motivated agents and waterTurnover.
Example additional createWorld option:
```ts
wasteMaintenance: {
  isolatedWaste: true,
  cadenceTicks: 4,
  minFragmentsPerOwner: 4,
  maxOwners: 4,
  maxPairs: 32,
  maxPairsPerOwner: 8,
  protectedSampleIds: [],
}
```
Off/omitted changes no snapshot fields. This initial scheduling choice is
not a physical rule. Budget caps are existing 256 owners/pairs; protected
IDs are an explicit unique live set of at most 256, supplied by the caller
(never silently inferred). The privileged controller can replace the
complete list with setWorldWasteMaintenanceProtections at a ready boundary.
No reservation authority or concurrent external waste processing is
supported. All references protected must still be live; stale protections
reject. The isolatedWaste literal certifies this restricted lifecycle, not
security or authentication. No arbitrary external raw inventory mutations.

The adapter initializes exactly one private scheduler bound to actual
World inventory/consumption, with canonical owners from the explicit
turnover registry checked against individual registrations. No prefix-only
authorization. All waste owners are nonspatial and not resource-action
owners. No waste exposed to perception, agent requests or treatment.
The current thermal contact graph contains only hub/structure owners; a
live graph check rejects any registered waste participating in contacts.
Any future reservation/contact/chemistry expansion invalidates this
contract until separately reviewed. The scheduler validates exact-grid
water/phase/temperature and protection compatibility. At a cadence check,
only owners with at least the configured number of unprotected fragments
and at least one exactly equal-temperature pair are eligible. The
threshold is per owner, not per temperature group; existing conservative
planner then selects eligible pairs. Skip the scheduler entirely when
there is no eligible owner, recording only lastCheckedTick. No empty
transaction or no-op event. Dynamic threshold eligibility can churn;
round-robin opportunity bound applies to a fixed eligible set only.
Budget caps bound actual visits/combines/receipt size, not registry,
protection, thermal graph or owner fragment discovery costs.

## Lifecycle

All observations/decisions, stable-ID actions, feed/drink commits, water
turnover, biological time, feedback, environment and thermal contacts,
then ordinary deposit cleanup complete before maintenance. The completed
logical tick marker is set; dedicated maintenance phase excludes direct
actions/reentrant stepping. Controller checks all individual lastOutcome
ticks, turnover cursors, no pending feedback, paired authority identity,
registry, isolation and live exclusions. It certifies the completed ready
boundary to the existing scheduler with current revision. Phase returns
to ready only after success. The World stores a read-only projection of
the scheduler cursor, lastCheckedTick, latest bounded receipt and current
exclusions; no second scheduler state or unbounded lineage list. Snapshot
includes this projection only when enabled. No World restoration claimed.

One inventory.waste_maintenance event per committed or failed phase
records actual ordered attempts and lineage, revision boundaries, retired
and new sample IDs and cursor. No rewriting historical biological receipts:
their original IDs describe actual past transfers, not present handles.
History is the existing bounded ledger, so retention remains bounded and
maintenance events may evict older events. Latest receipt remains bounded
even if ledger capacity is one. No alias of retired IDs. Global allocation
and revision metadata change, including later non-waste allocations.

On returned failed/partial-failure receipt, publish actual prefix (and
failure) and latch World failed. Earlier owner commits and completed
simulation interval remain committed; completedTick marks the last actual
simulation interval, but failed phase is NOT a restartable boundary.
A thrown maintenance preflight/exception similarly halts after the
completed simulation interval; no rerun, no further direct actions.
Already committed inventory transactions are never rolled back across
owner batches. No recovery from a partially completed World snapshot.
No new water loss, metabolism, energy credit or treatment.

## Verification

Transfer-only World diagnostics fail closed before mutation/observer
attachment, without changing their existing audit algorithms. Adjacent
nutrition/water verifiers remain usable on genuine pre/post transaction
captures, and existing independent maintenance verifier checks each
actual scheduler invocation (including failure prefix). Tests compare
complete paired state, exact same-temperature lineage, stable protection,
historical events, exact grid masses, sensible heat, independent feeding/
drinking cursors and feedback, thermal and search-recovery compatibility.
Across arms compare per-tick physiology, policy/observation/agent state,
ordered non-waste samples without absolute IDs, per-owner material/phase/
temperature partitions, normalized actual receipt movements and event
summaries. Within identical schedules compare complete snapshots. No
byte-identical snapshots across deliberate retirement, no universal
future thermal equivalence or long-term survival guarantee.

Browser: checkbox only available when turnover active, cadence/threshold
inputs, fixed documented owner and pair budgets, stats and selected-agent
waste fragment count, actual latest receipt status/lineage and cursor.
No implicit activation or independent browser simulation logic.

Run:
```sh
npm ci
npx tsc -p tsconfig.sim.json
node --test tests/world-waste-maintenance.test.mjs
GAIA_EXTENDED_WORLD_MAINTENANCE=1 node --test tests/world-waste-maintenance.test.mjs
npm test
npm run typecheck
npm run build
```
Benchmark: seed42, 14 agents, 60s/tick, same source mass/rate in all arms,
thermal demo 40 ticks and mixed recovery 100 ticks with food/water. Off,
eager (cadence 1/threshold 2), conservative (4/4), same 4/32/8 budgets.
Warmup + one measured repeat in mandatory CI, optional three alternated
repeats. Wall-clock total step loop includes actual integrated maintenance,
threshold checks, registry/thermal validation and publication. Separately
time actual scheduler.run only (subset of total; excludes controller
eligibility and history), 20 complete World snapshot serializations and
final bytes including lineage events. No timing threshold, no retained
heap or universal speedup claim. Independent verifier measured separately
from timed loops. Reports emitted from actual execution.
