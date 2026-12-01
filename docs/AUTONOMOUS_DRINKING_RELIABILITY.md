# Autonomous drinking reliability — Sprint 004

Base f65cf12. Separate privileged observer and benchmark; no production changes.
The previous drinking-disabled motivated audit is untouched. Enabled scenarios
retain all 14 registered individuals (removal/spawning is not supported).
The original three-agent deprivation row is reproduced separately; compare
only matched 14-agent seed/time/range/capacity rows for the effect of water.
Source selection in the scenario builder is omniscient only during setup,
not a policy capability. No automatic consolidation or water turnover.

The audit samples initial and completed tick boundaries. It reuses the prior
independent consumption boundary inspection and reconstructs the water sample
ledger in stable agent/receipt order, allowing unrelated wood/stone splits
between drink commits. Checks all live owners, exact per-material and total
mass, identity/non-reuse and monotonic allocation, aggregate sensible energy
within 1e-12 relative, source and individual reservoir deltas, exact sample
phase/material/temperature, receipt and current-tick event attribution and
sequence, and biology advancement from actual activity after committed relief.
The receipt is not reapplied. Event capacity defaults to 256; fails if a
single tick could evict its own events. Existing retained history is not
needed. First discovery means observed source (even depleted); first available
discovery means at least one dose observed. Unknown-search movements are
successful moves selected for water with search-only feasibility, distinguished
from known-target approach. Search streak is consecutive search movement;
max search moves without drink counts cumulative search moves between commits,
including intervening rest/work. First reconsideration means first later
selected non-water goal, not proof of adaptive learning. Immediate following
tick non-water selection after positive relief is counted separately.
Capacity-blocked agent-ticks count insufficient free capacity before actions;
saturated means less than a full dose remains, not necessarily exact fullness.
Zero condition is not death. No guarantee of global policy isolation from
checking local evidence alone, nor full World restoration. Snapshots include
bounded ledger, no timing. External timings include observer and serialization.

Future acceptance: turnover must reconcile exact body loss with registered
waste gain, retained and waste thermal energy, fractional accumulators and
unchanged consumption sequence on loss. Adaptive motivation should reduce
unproductive search, preserve opportunity discovery and resume work after
relief or impossibility without privileged information. Compare matched
seed/configuration, finite water and capacity; never require the observed
pathology to persist. Consolidation needs committed retirement/creation
lineage; current split-only checks deliberately fail on retirement.

## Measured baseline (2026-12-01)

Combined main [CI 46550871787](https://github.com/botsie02-lgtm/gaia/actions/runs/46550871787):
292/292, zero failures/skips, build passed. PRs #26, #28, #29 merged.
Audit commit 2938657: [push CI 46551622702](https://github.com/botsie02-lgtm/gaia/actions/runs/46551622702)
and [PR CI 46551654416](https://github.com/botsie02-lgtm/gaia/actions/runs/46551654416):
298/298 tests in each, zero failures/skips, TypeScript/Vite build passed.
All ten GAIA_DRINKING_RELIABILITY report rows and complete snapshot hashes
matched across the independent jobs. Demo also compares complete strings
directly. The four long rows ran via one-time capture, removed from normal CI.
Standalone contested fixture: agent 136 won, 137 rejected, one .5 kg commit,
zero source water, .5 kg retained, loser had no relief or sequence progression.

### Scenario configuration

Rows are seed/ticks/agents. Enabled dose .5 kg, coefficient 1.6 score/kg.
Demo and the five short enabled rows start hunger/fatigue 0, thirst .95,
condition 1; seed 7 uses default fresh state. Thermal enabled only in demo.
All physical. Ledger capacity 4096 in demo to reproduce original fixture,
256 in other enabled rows, 1 in disabled rows. Default motivation tuning.
Distant sources use farthest reachable land by Manhattan distance from hub,
row-major tie break. Source temperature differs (20 vs 30 C) but no body/source
thermal exchange or temperature-dependent drinking policy is modeled.

| Scenario | Seed/ticks/agents | Seconds/tick | Range/capacity | Source | Body capacity kg |
|---|---|---:|---|---|---:|
| demo | 42/40/14 | 60 | 2/512 | (27,16) 20 kg @ 20 C | 1 |
| accessible | 42/200/14 | 60 | 2/512 | (27,16) 20 kg @ 20 C | 1 |
| distant | 12345/200/14 | 300 | 2/32 | (0,0) 20 kg @ 30 C | 1 |
| exhaustion | 42/200/14 | 300 | 6/64 | (27,16) 1.25 kg @ 20 C | 1 |
| capacity | 2026/200/14 | 3600 | 6/512 | (26,17) 20 kg @ 20 C | 0.5 |
| zero-sight | 42/200/14 | 300 | 0/32 | (27,16) 20 kg @ 20 C | 1 |
| seed7-deprivation-3 | 7/1000/3 | 300 | 2/32 | disabled | — |
| seed7-deprivation-14 | 7/1000/14 | 300 | 2/32 | disabled | — |
| seed7-finite-near | 7/1000/14 | 300 | 2/32 | (26,17) 7 kg @ 20 C | 1 |
| seed7-finite-distant | 7/1000/14 | 300 | 2/32 | (1,0) 7 kg @ 30 C | 1 |

### Discovery, consumption and immediate reconsideration

Ranges are min/max ticks among individuals with a recorded event; dash means
none. Discovery includes visible depleted sources; available discovery requires
a full dose. Reconsideration column is next-tick non-water selection / next-tick
observations after a positive-relief drink. Relief sums normalized score deltas,
not kg or survival probabilities.

| Scenario | Discovered | First discovery range | Available discovery range | Drinkers | First drink range | Commits | Rejected drinks | Actual relief sum | Reconsiderations |
|---|---:|---|---|---:|---|---:|---:|---:|---:|
| demo | 14 | 1–4 | 1–4 | 14 | 1–6 | 14 | 0 | 11.200000 | 14/14 |
| accessible | 14 | 1–4 | 1–4 | 14 | 1–6 | 15 | 0 | 11.608667 | 15/15 |
| distant | 0 | — | — | 0 | — | 0 | 0 | 0.000000 | 0/0 |
| exhaustion | 14 | 1–1 | 1–1 | 2 | 1–2 | 2 | 2 | 1.600000 | 2/2 |
| capacity | 14 | 1–1 | 1–1 | 14 | 1–4 | 14 | 0 | 11.200000 | 14/14 |
| zero-sight | 1 | 1–1 | 1–1 | 1 | 1–1 | 2 | 0 | 0.956667 | 1/2 |
| seed7-finite-near | 14 | 1–17 | 1–17 | 14 | 54–84 | 14 | 0 | 5.893333 | 14/14 |
| seed7-finite-distant | 1 | 293–293 | 293–293 | 1 | 295–295 | 1 | 0 | 0.800000 | 1/1 |

Demo independently reproduced agent 136 at ticks 1–5: unknown search, observed
source at tick 2, arrived tick 3, .5 kg drink at tick 4 with thirst .954 ->
.154 after relief -> .155333 after modeled interval, selected explore at tick 5.
14 total drinks, 7 kg retained and 13 kg remaining; all 14 reconsidered on
the next tick. Accessible 200-tick scenario retains 7.5 kg. Zero sight does
not prohibit seeing a source on own tile: one individual drank twice without
movement.

### Physical conservation and saturation

| Scenario | Wood/stone/water kg | Total kg | Initial modeled J | Max global error J | Max step error J | Samples | Source/body water final kg |
|---|---|---:|---:|---:|---:|---|---|
| demo | 954/726/20 | 1700 | 665215287 | 0 | 0 | 136→186 | 13/7 |
| accessible | 954/726/20 | 1700 | 665215287 | 0 | 0 | 136→285 | 12.5/7.5 |
| distant | 942/762/20 | 1724 | 668266413 | 0 | 0 | 136→136 | 20/0 |
| exhaustion | 954/726/1.25 | 1681.25 | 642228662.625 | 0 | 0 | 136→155 | 0.25/1 |
| capacity | 954/801/20 | 1775 | 682288174.5 | 0 | 0 | 136→160 | 13/7 |
| zero-sight | 954/726/20 | 1700 | 665215287 | 0 | 0 | 136→138 | 19/1 |
| seed7-finite-near | 1028/756/7 | 1791 | 692985319.0999999 | 0 | 0 | 136→259 | 0/7 |
| seed7-finite-distant | 1028/756/7 | 1791 | 693278059.0999999 | 0 | 0 | 136→216 | 6.5/0.5 |

All enabled boundaries conserved each material and total mass exactly in these
calibrated fixtures. All eight enabled rows recorded zero aggregate sensible
energy error at compensated double precision; smaller numerical drift cannot
be excluded. Source and body water reconcile, sample IDs/phase/temperature
and registered ownership check at every boundary; no automatic consolidation.
This is not a whole-universe energy guarantee.

| Scenario | First below-dose tick | First zero source tick | Saturated agents final | First saturation tick range | Capacity-blocked agent-ticks | Contested requests/rejections |
|---|---:|---:|---:|---|---:|---|
| demo | — | — | 0 | — | 0 | 0/0 |
| accessible | — | — | 1 | 195–195 | 5 | 0/0 |
| distant | — | — | 0 | — | 0 | 0/0 |
| exhaustion | 2 | — | 0 | — | 0 | 3/2 |
| capacity | — | — | 14 | 1–4 | 2761 | 0/0 |
| zero-sight | — | — | 1 | 2–2 | 198 | 0/0 |
| seed7-finite-near | 84 | 84 | 0 | — | 0 | 0/0 |
| seed7-finite-distant | — | — | 0 | — | 0 | 0/0 |

Dose exhaustion leaves .25 kg, unusable at .5 kg dose; two successful drinks,
two rejected requests. In the capacity scenario all 14 reservoirs saturate
by tick 4 despite 13 kg remaining; 2,761 capacity-blocked agent-ticks. World
does not delete body water or grant hidden relief. It then selects food
search or rest despite high thirst, not a survival solution.

### Behaviour and deprivation

Rest columns voluntary/mandatory; idle/rejected include all actions, not just
drinking. Harvest/delivery units are abstract wood/stone units. Full cargo
columns total agent-ticks / max single-agent consecutive interval. Final
condition is normalized, not death or survival probability.

| Scenario | Moves | Harvest actions | Deliver actions | Rest V/M | Idle/rejected | Harvest/delivery units | Last delivery | Full ticks/max run | Final zero condition | Mean condition |
|---|---:|---:|---:|---|---|---|---:|---|---:|---:|
| demo | 491 | 40 | 6 | 0/0 | 0/9 | 40/13 | 36 | 150/16 | 0 | 0.998576 |
| accessible | 2220 | 160 | 53 | 0/336 | 0/16 | 160/141 | 198 | 877/47 | 0 | 0.998576 |
| distant | 2463 | 0 | 0 | 0/337 | 0/0 | 0/0 | — | 0/0 | 0 | 0.271132 |
| exhaustion | 2431 | 21 | 5 | 15/324 | 0/2 | 21/15 | 51 | 322/140 | 0 | 0.320881 |
| capacity | 2332 | 13 | 0 | 437/0 | 0/4 | 13/0 | — | 370/185 | 14 | 0.000000 |
| zero-sight | 0 | 0 | 0 | 546/0 | 2252/0 | 0/0 | — | 0/0 | 0 | 0.332929 |
| seed7-deprivation-3 | 2475 | 30 | 9 | 54/432 | 0/0 | 30/27 | 78 | 1017/927 | 3 | 0.000000 |
| seed7-deprivation-14 | 11602 | 93 | 34 | 249/2016 | 0/6 | 93/88 | 88 | 1234/928 | 14 | 0.000000 |
| seed7-finite-near | 11391 | 131 | 47 | 561/1848 | 0/8 | 131/120 | 165 | 3103/876 | 14 | 0.000000 |
| seed7-finite-distant | 11596 | 93 | 34 | 283/1987 | 0/6 | 93/88 | 88 | 1234/928 | 14 | 0.000000 |

| Scenario | Desired water | Selected water | Selected food | Unknown water search moves* | Known approach moves | Max search moves between drinks | Max consecutive search |
|---|---:|---:|---:|---:|---:|---:|---:|
| demo | 47 | 47 | 0 | 10 | 23 | 3 | 3 |
| accessible | 47 | 50 | 0 | 10 | 25 | 3 | 3 |
| distant | 2800 | 2463 | 0 | 2463 | 0 | 176 | 87 |
| exhaustion | 2697 | 2341 | 0 | 2314 | 23 | 174 | 83 |
| capacity | 2742 | 39 | 2182 | 0 | 25 | 0 | 0 |
| zero-sight | 2724 | 2 | 0 | 0 | 0 | 0 | 0 |
| seed7-deprivation-3 | 2772 | 2318 | 0 | 2318 | — | — | — |
| seed7-deprivation-14 | 12936 | 10786 | 0 | 10786 | — | — | — |
| seed7-finite-near | 12070 | 10132 | 0 | 10090 | 28 | 739 | 88 |
| seed7-finite-distant | 12832 | 10709 | 72 | 10706 | 2 | 775 | 88 |

* Disabled audit counts all water-selected movement, which is unknown search
because drinking is disabled. Enabled audit explicitly separates approach.
Seed 7 original three-agent deprivation reproduces 2,318 water searches,
927 full-cargo interval, last delivery 78, 27 units delivered and all three
condition zero; snapshot digest matches Sprint 003. Do not compare its raw
counts causally against fourteen-agent runs. Matched 14-agent seed 7:
88 units delivered disabled, 120 nearby, 88 distant; nearby exhausts at 84,
last delivery at 165, then 835 ticks without delivery. Nearby 14 drinks/14
drinkers, relief 5.893333; all reconsider next tick, but 10,090 unknown-search
moves and all condition zero remain. Distant source at (1,0): one agent
discovers at 293, drinks at 295, reconsiders at 296; 6.5 kg remains while
13 agents never observe it. It produces 10,706 unknown-search moves and
all condition zero. Compare matched 14-agent rows, not a claim that the
source location alone causes every difference (memory observations and
resource competition change with the supply).
Seed 12345 distant source has no discovery/consumption after 200 ticks,
2,463 successful unknown search moves, no deliveries. Capacity scenario
selects food 2,182 agent-ticks after water is blocked, zero deliveries.
These are productive-progress/availability limitations, not physical
conservation failures or proof of a particular route loop.

### Timing (external, two shared CI jobs)

| Scenario | Elapsed ms A/B | Heap after MiB A/B |
|---|---:|---:|
| demo | 456/366 | 15.00/14.90 |
| accessible | 1514/1658 | 16.96/24.23 |
| distant | 1146/1023 | 19.10/17.62 |
| exhaustion | 1561/1329 | 22.16/20.92 |
| capacity | 2791/2267 | 25.88/24.72 |
| zero-sight | 556/512 | 21.24/20.02 |
| seed7-deprivation-3 | 952/975 | 11.30/12.56 |
| seed7-deprivation-14 | 2460/2033 | 16.44/26.39 |
| seed7-finite-near | 7664/5786 | 16.19/17.87 |
| seed7-finite-distant | 5728/5165 | 21.82/22.89 |

No controlled overhead or peak-memory claim. Observer repeatedly snapshots
and checks indexed owners, with cost that grows with live samples; not an
optimized runtime profile. One-time capture measured 40/200/1000 tick
scenarios; optional 2000 tick workload supplied but not executed.
No full-population expansion or full-world restoration.

### Reproducible snapshots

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

### Reproduction

```sh
npm ci
npx tsc -p tsconfig.sim.json
node --test tests/autonomous-drinking-reliability.test.mjs
node scripts/benchmark-drinking.mjs
node scripts/benchmark-drinking.mjs --extended
node scripts/benchmark-drinking.mjs --longer
npm test
npm run build
```

Or pass explicit JSON configuration to the benchmark as its sole argument.
The seed 7 matched near scenario is
`{"seed":7,"ticks":1000,"perceptionRange":2,"memoryCapacity":32,"tickDurationSeconds":300,"drinking":{"sources":[{"x":26,"y":17,"massKg":7,"temperatureC":20}],"doseKg":0.5,"bodyCapacityKg":1,"thirstReliefPerKg":1.6}}`.

### Acceptance baseline for next specialists

- Biology: verify modeled water loss is an accounted transfer to registered
  waste, with exact kg, temperature, identity and energy conservation,
  deterministic fractional accumulation and no drink-sequence advance
  from turnover alone. Reconcile source + body + waste; verify finite
  supplies and no relief from body water loss. Saturation must unblock
  only when genuinely sufficient capacity is freed. New behavior must
  retain prior invariants, not mask deprivation by resetting thirst.
- Intelligence: repeat seed 7 disabled and finite near/distant matched rows;
  measure successful discovery/drinking separately from movement, reduction
  of long unsuccessful search streaks, resumed deliveries and full-cargo
  duration, without assuming any source is globally known. Compare actual
  relief and condition, not just goal scores. Preserve necessary search
  for unknown but available resources.
- QA/World Systems: test same-tick competition, repeated rejection and
  source reobservation, zero-relief physical commits, bounded event retention,
  full registry/receipt attribution. No regressions to drinking-disabled
  audit, exact replay, or thermal mass/energy accounting. Saturated state
  equality alone cannot distinguish one time advancement from repeated
  clamped updates; the unsaturated traces establish order and interval
  effects. Full-world restore still absent.

