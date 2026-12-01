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

## Measured baseline (2026-12-01)

Combined main [CI 46552918885](https://github.com/botsie02-lgtm/gaia/actions/runs/46552918885)
323/323 passing with build. PRs #30–#32 merged. Audit commit
0850f03: [push CI 46553780660](https://github.com/botsie02-lgtm/gaia/actions/runs/46553780660)
and [PR CI 46553798213](https://github.com/botsie02-lgtm/gaia/actions/runs/46553798213)
both passed 330/330 tests, zero failures/skips, TypeScript/Vite build.
All ten original World report rows matched between jobs and all ten complete
snapshot digests match the previous Sprint 004 documented digests. The two
standalone report rows (four-cycle and fractional) match across jobs too.
Extended capture was one-time; the expensive runs remain opt-in.
No integrated turnover/adaptive behavior was run.

### Four-cycle reproduction

Synthetic body capacity .5 kg, relief coefficient .5/kg, rate 500000 mg/h,
initial thirst .75/hunger .1/fatigue .2/condition .9. Two 1 kg potable samples
at 12 and 42 C, 2 kg wood at 30 C. One hour each, actual .5 kg drink followed
by .5 kg loss, then elapsed-time advancement. Also attempt a drink while
full each cycle and a fifth drink after exhaustion; waste drink rejected.

| Cycle | Drink kg | Loss kg | Potable kg | Body kg | Waste kg | Thirst after drink | Thirst after time | Revision | Samples |
|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| 1 | 0.5 | 0.5 | 1.5 | 0 | 0.5 | 0.50 | 0.58 | 2 | 4 |
| 2 | 0.5 | 0.5 | 1 | 0 | 1 | 0.33 | 0.41 | 4 | 4 |
| 3 | 0.5 | 0.5 | 0.5 | 0 | 1.5 | 0.16 | 0.24 | 6 | 5 |
| 4 | 0.5 | 0.5 | 0 | 0 | 2 | 0.00 | 0.08 | 8 | 5 |

Initial/final material masses water 2 kg and wood 2 kg, total 4 kg.
Maximum observed per-material error 0 kg, max step/global sensible energy
error 0 J; initial/final 3541164.5999999996 J.
Samples 3→5, no deleted/reused identities.
All four cycles match Biology's actual published CI trace. Full-body
requests, empty potable source and waste-source requests leave complete
paired state unchanged. No physiological changes during turnover, including
drinking sequence; time advancement is explicitly a separate call.
Repeated execution and paired continuation with nonzero carry pass.
SHA-256 of paired state: `5a9bc2ee8d4a48f725938bf653f09cb2e7cc8939bb98398f8c8060197a049727`.

### Fractional loss, fragmentation and external performance

One initial 1 kg retained sample at 35 C, rate 123457 mg/h, one hour
subdivided into 3600 one-second intervals, each independently audited.
Compare an independently restored initial state with one contiguous hour.

| Measurement | Subdivided | One interval |
|---|---:|---:|
| Loss kg | 0.123046875 | 0.123046875 |
| Final carry numerator | 1511884800000 | 1511884800000 |
| Inventory revisions | 126 | 1 |
| Live samples | 127 | 2 |

3474 zero-movement and 126 positive-transfer intervals, exact
per-material mass. Max absolute observed step/global sensible energy error
2.3283064365386963e-10 J, consistent with numerical summation drift, not a physical
conservation failure. Same water/carry does not imply same allocation or
revision history. The 126 positive losses leave 126 waste samples and one
body sample versus one each for the long interval. No consolidation.
Elapsed ms 2566 / 3654; heap after
MiB 9.34 / 8.85.
These include independent snapshot/owner checks, not isolated production
performance or peak heap. No performance threshold or scaling guarantee.

Additional regression fixtures cover thirds of one quantum (9375 ms at
125000 mg/h: carry 1200000000000, 2400000000000, then one quantum and zero
carry), stale and duplicate intervals, gaps, empty and zero-rate reservoirs,
no debt after depletion, whole + partial moves, shared/separate waste,
unrelated water, distinct temperatures, allocator exhaustion rollback,
invalid waste-source registration and paired restoration. Negative controls
reject altered receipt/carry, false rejection, unregistered ownership,
physiological and timing corruption.

### Reproduced original World behaviour

No turnover/adaptive integration. Configurations identical to Sprint 004;
all physical, seed 7 uses 300 s/tick, range 2/memory 32, default biology,
thermal off. The first two seed 7 rows are drinking-disabled; 3-agent
historical row is not a controlled comparison to the 14-agent rows.
Near source 7 kg at (26,17), 20 C; distant source 7 kg at (1,0), 30 C;
dose .5 kg, capacity 1 kg, relief 1.6/kg.

| Scenario | Ticks/agents | Unknown water search moves | Known approach | Drinks | Rejected drinks | Delivered units | Last delivery tick | Max full cargo run | Final zero condition | Source/body kg |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---|
| demo | 40/14 | 10 | 23 | 14 | 0 | 13 | 36 | 16 | 0 | 13/7 |
| accessible | 200/14 | 10 | 25 | 15 | 0 | 141 | 198 | 47 | 0 | 12.5/7.5 |
| distant | 200/14 | 2463 | 0 | 0 | 0 | 0 | — | 0 | 0 | 20/0 |
| exhaustion | 200/14 | 2314 | 23 | 2 | 2 | 15 | 51 | 140 | 0 | 0.25/1 |
| capacity | 200/14 | 0 | 25 | 14 | 0 | 0 | — | 185 | 14 | 13/7 |
| zero-sight | 200/14 | 0 | 0 | 2 | 0 | 0 | — | 0 | 0 | 19/1 |
| seed7-deprivation-3 | 1000/3 | 2318 | — | — | — | 27 | 78 | 927 | 3 | —/— |
| seed7-deprivation-14 | 1000/14 | 10786 | — | — | — | 88 | 88 | 928 | 14 | —/— |
| seed7-finite-near | 1000/14 | 10090 | 28 | 14 | 0 | 120 | 165 | 876 | 14 | 0/7 |
| seed7-finite-distant | 1000/14 | 10706 | 2 | 1 | 0 | 88 | 88 | 928 | 14 | 6.5/0.5 |

Seed 7 near exhausts at 84, last delivery 165, 835 subsequent ticks without
delivery; 14 drinkers and 5.893333 total actual relief, all 14 reconsider next
tick. Distant: one discoverer at 293, one drink at 295 and 6.5 kg remaining;
13 agents never discover. Disabled original three-agent baseline exactly
reproduces 2318 searches, 927 full-cargo interval, 27 delivered, last delivery
78, all three zero condition. Matched fourteen-agent near improves delivery
88→120 but increases full-cargo agent-ticks 1234→3103; distant remains 88.
No claim of survival or improvement from standalone new features.
All eight enabled World rows report exact material mass and zero aggregate
sensible energy discrepancy at compensated precision. Near/distant totals
1791 kg (wood 1028, stone 756, water 7); live samples 136→259 and 136→216.

| Seed 7 scenario | Elapsed ms A/B | Heap after MiB A/B |
|---|---:|---:|
| seed7-deprivation-3 | 1408 / 1817 | 14.68 / 12.83 |
| seed7-deprivation-14 | 4592 / 5067 | 17.66 / 23.14 |
| seed7-finite-near | 10158 / 7952 | 16.51 / 14.45 |
| seed7-finite-distant | 6867 / 7339 | 21.72 / 18.09 |

All four long runs executed on the initial implementation commit only.
External measurements are shared-runner diagnostics, not a controlled
comparison of adaptive/turnover costs. The extended tests are removed from
normal CI, but identical benchmarks remain runnable.

### World snapshot digests

- demo: `c7942d6d030d6fe2a69c30d258337d04aaec0b1c9a36e6b66e33a790da9190c8`
- accessible: `cc43dcc45ab79a7eb7df37714e5dde7cbb3dc71bc0af0f330e617952a8e55af4`
- distant: `ca2caa7f2d04b3d27d74c311c378824ca6a1ba56c0a35341953094c5535fa9cf`
- exhaustion: `9fc1b92a338156e10212cd95ce9f50480c6d75ae1f2e606fdd2e022fbcc27cb8`
- capacity: `13336151e7a8c3fe0047434bfb86d596bab856eff05758f1a6ec231d758a2f1e`
- zero-sight: `96a08a10df3fbf4ecf861be141c45eb92729b913a49f545ad56d80e0898a7460`
- seed7-deprivation-3: `783465fb47f4668d4d096c2274c0b843065a357da6f9d6405900d029b941bde9`
- seed7-deprivation-14: `f24937ddfdba039b16617ea16ec3006686827557bef67cb4993204884350af4c`
- seed7-finite-near: `e2125b867afa4ab72fe6084d4051c9c6af238d9658f12cd899fe84b7899798ff`
- seed7-finite-distant: `c901c10d5a43ca30c22d32673c1cf764f1b298a91abaaecf97f8c44a90bc9b1f`

### Reproduce

```sh
npm ci
npx tsc -p tsconfig.sim.json
node --test tests/physical-turnover-audit.test.mjs
node scripts/benchmark-turnover.mjs
node scripts/benchmark-turnover.mjs --fractional
node scripts/benchmark-turnover.mjs --world
npm test
npm run build
```

### Partial-tick recovery risk

A standalone committed drink and subsequent failed loss are separate
transactions. Failure of the loss cannot roll back already committed
drinking. The permanent regression models this with a whole potable transfer
at an exhausted sample allocation cursor followed by a loss requiring a
split; it checks that the failed interval cannot erase the earlier commit,
the old drinking sequence cannot replay, and neither loss nor elapsed
physiology is published by the failed interval. This is a controller-level
risk illustration, not integrated World fault recovery. Future World must
define halt/resume semantics, not catch and silently continue.

### Remaining limitations

No new production behavior or unverified survival claims. The observer
requires grid-safe total water, and does not authenticate arbitrary saves or
prove exact internal event ordering within a transaction. Independent
calculation verifies expected numeric results under the documented model,
not real physiological validity. A caller-supplied owner registry is not
permission/potability certification. Large shared-waste owner capacity and
extreme aggregate quantities beyond audit bounds need separate evaluation.

