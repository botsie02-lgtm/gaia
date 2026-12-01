# Independent physical turnover audit — Sprint 005

Base 4b49d19. Standalone physical turnover only; no integrated World turnover
or adaptive survival claim. The prior consumption, motivated and drinking
audits are unchanged. New observer uses actual adjacent before/after paired
snapshots and actual receipt or observed rejection. It checks existing owner
and indexed views plus explicit potable-source/body-water/waste-water/other
registry (including empty owners), exact grid water partition and all-material
mass/energy tolerance 1e-12. It derives loss independently from integer
mg/hour, elapsed ms and prior carry with BigInt dimensional conversion,
clamps demand to body water and uses prefix mass intervals to reconstruct
whole/split identities and exact unchanged unrelated samples. It verifies
the full authority snapshot except the expected cursor/carry/revision change.
No physiological update or drinking sequence advance by loss. Old drinking
auditor is reused with waste mapped to unrelated for its existing contract;
additional checks protect turnover and waste. Adjacent operation boundaries
only, no concurrent actions; caller authenticates actual receipt/exception.
Safe aggregate water grid is narrower than production per-owner capacity;
no arbitrary-scale claim. No transient within-transaction visibility.

## Four-mode acceptance checklist (future, NOT verified)

Use original (turnover off, adaptive off), turnover only, adaptive only,
both enabled. Same seed, tick count/duration, all 14 registered agents,
initial physiology, water sources/dose/capacity, memory/range, thermal
configuration, event retention and motivation tuning. Set explicit turnover
rates, destination registry and adaptive tuning/version, identical wherever
enabled. Compare seed 42 accessible, seed 7 near/distant 1000-tick, dose
exhaustion, zero sight and single-dose stable-ID contention, capacity-limited
and zero-relief commits. Original three-agent disabled deprivation remains
a separate historical comparison; do not remove bodies from enabled World.

Hard invariants (all modes):
- Original mode reproduces existing snapshots and reports when new options
  omitted/false. No legacy or knowledge policy changes.
- All agents observe/plan from pre-action local evidence once; adaptive
  selected action is executed, not nested base request. Hidden potable stock,
  waste and unrelated owner positions do not become policy inputs.
- Resolve in stable ID order. For each individual capture adjacent actual
  action boundary, then turnover interval, then biological time boundary.
  Drink commits relief and sequence once before physical loss; turnover
  consumes current inventory revision after preceding commits, includes
  newly drunk water, never applies relief, and frees capacity for the next
  decision. Advance physiology once using actual resolved activity for full
  interval; rejected drink is awake baseline, forced rest is rest. Use exact
  tick-duration-to-ms conversion and contiguous cursor start/end. Direct
  action execution must not advance either clock.
- Verify receipts/events only after commit, distinct zero-loss and physical
  loss, exact per-individual interval and drink sequence; no extra feedback
  from loss. Adaptive feedback exactly once from actual action receipt
  (positive actual relief, not mass or intended thirst relief); forced rest
  does not charge an unsuccessful search. No pending feedback at tick end.
- Check source+body+waste+unrelated water, per-material and total mass,
  indexed/registered owners, exact water lineage, phase/temp and sensible
  energy across every boundary. No waste reuse or implicit replenishment.
  No consolidation unless explicitly invoked and audited with retirement
  lineage; previous split-only assumptions remain valid otherwise.
- Test nonzero fractional carry, zero-rate/empty intervals, full-to-available
  capacity, finite stock, shared waste, rejected/duplicate/stale requests,
  actual transaction rollback and independent replay. Preserve paired
  consumption state plus interval/feedback/receipt completion markers.
- Inject failures at action commit, turnover and time/feedback boundaries.
  World has no global transaction: halt on incomplete tick and report which
  agents/phases committed. Never retry whole tick blindly or advance time
  on a failed loss. Define resume from trusted checkpoint or explicit
  idempotent phase continuation before continuing. No crash-safe claim.
- Exact deterministic full snapshot reproduction for each mode; verify
  paired standalone restore only, no claim of full World restore.

Behavioural acceptance is comparison not guaranteed improvement: report
discovery/first positive relief, zero-relief commits, source depletion and
sub-dose residue, actual rejection reasons, loss kg, waste, saturation
duration and capacity reopening, cursor/carry, raw desired vs base/adaptive
selected goals, search-only and known approach moves, ordinary exploration
(relabeling is not progress), retries/exclusions, actual harvest/deliver,
last delivery and full-cargo duration, condition and zero-condition ticks.
Compare matched rows with exact denominators, retain observed regressions.
Adaptive retry may delay reachable sources; require short accessible fixture
to retain discovery/drinking and quantify any delay in distant scenarios.
Turnover can increase consumption and hasten finite source depletion; no
guaranteed viability. Food remains unavailable. No realistic physiology.

Fragmentation: repeated fractional losses can create a fresh sample per
positive interval. Shared waste owner scans and indexed sorting, snapshots,
receipt storage and audit cost grow with sample count. Measure sample
allocation/retirement, per-owner sizes, positive/zero interval counts,
external elapsed/heap separately, no timing threshold. Do not compact
automatically or merge unequal temperatures. Need explicit commit stream
if future consolidation retires IDs within a tick.

Measured results pending CI.
