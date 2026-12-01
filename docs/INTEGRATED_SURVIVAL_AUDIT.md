# Integrated survival audit — Sprint 006

Base 0793fc5; independent QA only. No existing audit changes, no production
policy changes. Discovery foundation remains disabled. Fresh complete physical
drinking Worlds only. Completed-tick inspection reuses consumption and turnover
boundary inspectors and reconstructs water lineage from actual receipts in
stable agent order (allows other allocations between commits). Checks exact
per-material totals on current grid, compensated sensible energy at 1e-12
relative tolerance, allocation lifecycle, owner registry, source projection,
body/waste balance, exact integer loss/carry, event attribution, actual activity
and physiology, feedback identity/counters. Does not prove intermediate
transaction states from final snapshots. Short fixtures additionally attach
test-only synchronous authority wrappers; actual requests, exceptions and
adjacent before/after snapshots go to existing independent drinking/turnover
auditors, biological calls are counted and compared to pure biology; feedback
is compared against pure feedback transition from actual pre-feedback state.
No production planner called by the audit; these API comparisons verify
controller integration, not independent biological equations or adaptive rules.
Wrapper is removed in finally, no concurrent callers or direct actions during
audited ticks. Final equality after saturated scores alone cannot prove time
call count; actual adjacent wrappers provide call evidence for short fixtures.

Geographic metrics: exact per-agent sets in the observer only, pre-action
observed terrain coordinates across every tick, not memory entries. Union
sight is observer aggregate, not shared knowledge. Repeated tile instances
include resampling; no-new-sight move is the current observation with zero
new coordinates, NOT effect of the ensuing move. Revisit uses actual move
endpoint previously visited. Unknown water search, known approach, food
search, ordinary exploration and other move classes are separate. Count
actual committed drinks and positive relief separately, first available
discovery requires a dose, first drink and first positive relief per agent.
No causal claim based only on labels, no claim of geographic reachability
from coverage alone. Raw desired/base selected/actual selected goals separate.
Full cargo duration is post-tick agent-ticks. All state kept in observer,
not bounded policy memory; no scalability claim.

## Discovery acceptance for upcoming World integration (not verified)

Compare discovery off/on at fixed seed, duration, memory/range, all 14
individuals, initial physiology, finite sources, rates, dose, capacity,
thermal and adaptive flags. Run both original/adaptive policies, with and
without turnover. Require explicit opt-in and byte-identical disabled
snapshots. Use seed7 near/distant and seed12345 distant, seed42 same-tile
and short accessible, unavailable and sub-dose cases; include independent
interior sites and additional seeds. Record denominators and censored times
(null for no sight/drink). No hidden source/global map input, one genuine
observation per tick even while other goals active, bounded state, no memory
budget overrun, known approach/drink unchanged, mandatory rest and retry
restrictions honored. No invented availability, no survey movement at range
zero, no relief without commit, preserve all physical invariants and failure
latch. Compare complete snapshots within each configuration.

Proposed measurable targets (Architecture may approve/adjust): seed7
distant original at least one available discoverer and drinker; adaptive
must recover at least one, with first successful drink by 1000 ticks.
Seed12345 distant at least one discoverer and committed drink by 200 ticks.
Near seed7 14 drinkers, no regression in finite source accounting; accessible
seed42 14 drinkers by 40 ticks. Report union and summed individual tiles,
repeated tile rate, no-new-sight/revisit fraction by movement category,
first available discovery and first drink, total positive relief, rejected
requests, delivery and full cargo and condition. Aim for higher individual
coverage and lower repeat fraction on distant rows, but do not reject a
genuine useful discovery solely because less area is visited. Quantify all
regressions (including cargo saturation and timing), never assert that fewer
search-labelled moves or more deliveries proves survival. No pathology
frozen into permanent tests.

## Nutrition audit prerequisites (future only)

Explicit edible material/profile, species and permitted dose; physical
identity/ownership and finite supply, no wood-as-food shortcut. Separate
ingestion from digestion/absorption, metabolic stores, chemical and sensible
energy, oxygen and waste; per-element conservation for transformations and
explicit external exchanges. Verify limiting reactants and actual committed
products; distinguish mass, calories and normalized relief. No relief on
rejection/duplicate, no double time or feedback, no hidden nutrient creation,
competing requests, saturation, rollback, deterministic paired continuation,
unavailable/unknown food, food/water goal interaction and actual knowledge.
No nutrition-specific production rule implemented.

## Actual measurements (2026-12-01)

Base 0793fc5: [combined main CI 46559875229](https://github.com/botsie02-lgtm/gaia/actions/runs/46559875229),
344/344 passing and build. PRs #33–#35 merged. First QA commit c3f83cf
failed typecheck (base motivation projection has no decision field);
corrected in 56c1fd4. At 56c1fd4 [push CI 46560782212](https://github.com/botsie02-lgtm/gaia/actions/runs/46560782212)
and [PR CI 46560787460](https://github.com/botsie02-lgtm/gaia/actions/runs/46560787460)
both executed full capture: 349/350 passed, one failure solely strict
equality of rounded 1.35 with actual 1.3499999999999999. Build skipped.
No mass, lineage, authority, interval, coverage or failure-fixture
assertion failed. Correct test score tolerance to 1e-12 absolute, not
physical invariants. All 17 deterministic rows including snapshot hashes
matched across jobs; all eight seed7 hashes match merged main matrix.
Short fixtures also directly compared independent complete snapshots.
Extended capture removed from default CI after measurement; final short
replays use independent plain World to compare complete strings, rather
than duplicating costly observer work.

### Configuration

All 14 registered individuals, physical resources, .5 kg dose, 1.6 relief/kg,
500000 mg/h where enabled. Original/turnover/adaptive/both are independent
opt-in flags. Thermal only demo; initial thirst .95 except seed7 default
biology. Event capacity 4096 demo/repeat, 256 elsewhere. Historical
three-agent disabled deprivation is separate, not compared causally.

| Scenario | Seed/ticks | Seconds/tick | Range/memory | Source | Capacity kg |
| --- | --- | --- | --- | --- | --- |
| repeat | 42/60 | 3600 | 0/512 | (24,16) 2kg @20C | 0.5 |
| demo-original | 42/40 | 60 | 2/512 | (27,16) 20kg @20C | 1 |
| demo-turnover | 42/40 | 60 | 2/512 | (27,16) 20kg @20C | 1 |
| demo-adaptive | 42/40 | 60 | 2/512 | (27,16) 20kg @20C | 1 |
| demo-both | 42/40 | 60 | 2/512 | (27,16) 20kg @20C | 1 |
| 12345-distant-original | 12345/200 | 300 | 2/32 | (0,0) 20kg @30C | 1 |
| 12345-distant-turnover | 12345/200 | 300 | 2/32 | (0,0) 20kg @30C | 1 |
| 12345-distant-adaptive | 12345/200 | 300 | 2/32 | (0,0) 20kg @30C | 1 |
| 12345-distant-both | 12345/200 | 300 | 2/32 | (0,0) 20kg @30C | 1 |
| seed7-finite-near-original | 7/1000 | 300 | 2/32 | (26,17) 7kg @20C | 1 |
| seed7-finite-near-turnover | 7/1000 | 300 | 2/32 | (26,17) 7kg @20C | 1 |
| seed7-finite-near-adaptive | 7/1000 | 300 | 2/32 | (26,17) 7kg @20C | 1 |
| seed7-finite-near-both | 7/1000 | 300 | 2/32 | (26,17) 7kg @20C | 1 |
| seed7-finite-distant-original | 7/1000 | 300 | 2/32 | (1,0) 7kg @30C | 1 |
| seed7-finite-distant-turnover | 7/1000 | 300 | 2/32 | (1,0) 7kg @30C | 1 |
| seed7-finite-distant-adaptive | 7/1000 | 300 | 2/32 | (1,0) 7kg @30C | 1 |
| seed7-finite-distant-both | 7/1000 | 300 | 2/32 | (1,0) 7kg @30C | 1 |

### Discovery, water and turnover

Ranges only among observed events; dash means none, not zero time.
First available sight requires full dose. Loss intervals positive/zero;
disabled 0/0. Physical partitions authoritative.

| Scenario | Discoverers/drinkers | First available sight range | First drink range | Drinks/rejections | Relief sum | Exhausted tick | Final water kg S/B/W/U | Loss intervals +/0 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| repeat | 1/1 | 1–1 | 1–1 | 4/0 | 1.350000 | 6 | 0/0/2/0 | 4/836 |
| demo-original | 14/14 | 1–4 | 1–6 | 14/0 | 11.200000 | — | 13/7/0/0 | 0/0 |
| demo-turnover | 14/14 | 1–4 | 1–6 | 14/0 | 11.200000 | — | 13/2.615234375/4.384765625/0 | 527/33 |
| demo-adaptive | 14/14 | 1–4 | 1–6 | 14/0 | 11.200000 | — | 13/7/0/0 | 0/0 |
| demo-both | 14/14 | 1–4 | 1–6 | 14/0 | 11.200000 | — | 13/2.615234375/4.384765625/0 | 527/33 |
| 12345-distant-original | 0/0 | — | — | 0/0 | 0.000000 | — | 20/0/0/0 | 0/0 |
| 12345-distant-turnover | 0/0 | — | — | 0/0 | 0.000000 | — | 20/0/0/0 | 0/2800 |
| 12345-distant-adaptive | 0/0 | — | — | 0/0 | 0.000000 | — | 20/0/0/0 | 0/0 |
| 12345-distant-both | 0/0 | — | — | 0/0 | 0.000000 | — | 20/0/0/0 | 0/2800 |
| seed7-finite-near-original | 14/14 | 1–17 | 54–84 | 14/0 | 5.893333 | 84 | 0/7/0/0 | 0/0 |
| seed7-finite-near-turnover | 14/14 | 1–17 | 54–84 | 14/0 | 5.893333 | 84 | 0/0/7/0 | 168/13832 |
| seed7-finite-near-adaptive | 14/14 | 1–17 | 54–84 | 14/0 | 5.753333 | 84 | 0/7/0/0 | 0/0 |
| seed7-finite-near-both | 14/14 | 1–17 | 54–84 | 14/0 | 5.753333 | 84 | 0/0/7/0 | 168/13832 |
| seed7-finite-distant-original | 1/1 | 293–293 | 295–295 | 1/0 | 0.800000 | — | 6.5/0.5/0/0 | 0/0 |
| seed7-finite-distant-turnover | 1/1 | 293–293 | 295–295 | 1/0 | 0.800000 | — | 6.5/0/0.5/0 | 12/13988 |
| seed7-finite-distant-adaptive | 0/0 | — | — | 0/0 | 0.000000 | — | 7/0/0/0 | 0/0 |
| seed7-finite-distant-both | 0/0 | — | — | 0/0 | 0.000000 | — | 7/0/0/0 | 0/14000 |

Repeat exact drink ticks 1,2,4,6, .5 kg each; 2 kg exhausted at tick6,
relief 1.3499999999999999, 840 actual biology calls, 4 positive and 836
zero loss calls, 4 capacity reopenings. All 14 condition zero. Demo:
14 drinks, 560 actual biology calls per mode; turnover 527 positive/33
zero loss; 13/2.615234375/4.384765625 kg vs 13/7/0. Adjacent energy
discrepancy zero for all demo/repeat calls.

### Geographic novelty and movement

Move class cells moves/no-new-sight/revisited endpoints; pre-action
observation associated with action, not effect of subsequent move.
Repeated tiles are instances. Individual sight sum is not union.

| Scenario | Union/individual sight | Observed/repeated tile instances | New/repeated sight ticks | Unknown water | Known water | Unknown food | Explore | Other |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| repeat | 14/14 | 840/826 | 14/826 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 |
| demo-original | 198/1503 | 7280/5777 | 418/142 | 10/0/0 | 23/0/0 | 0/0/0 | 196/20/0 | 262/105/66 |
| demo-turnover | 198/1503 | 7280/5777 | 418/142 | 10/0/0 | 23/0/0 | 0/0/0 | 196/20/0 | 262/105/66 |
| demo-adaptive | 199/1512 | 7280/5768 | 431/129 | 10/0/0 | 23/0/0 | 0/0/0 | 202/20/0 | 257/84/54 |
| demo-both | 199/1512 | 7280/5768 | 431/129 | 10/0/0 | 23/0/0 | 0/0/0 | 202/20/0 | 257/84/54 |
| 12345-distant-original | 1188/7064 | 34227/27163 | 2167/633 | 2463/317/166 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 |
| 12345-distant-turnover | 1188/7064 | 34227/27163 | 2167/633 | 2463/317/166 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 |
| 12345-distant-adaptive | 690/3559 | 36064/32505 | 1112/1688 | 1232/456/300 | 0/0/0 | 0/0/0 | 74/34/15 | 616/457/359 |
| 12345-distant-both | 690/3559 | 36064/32505 | 1112/1688 | 1232/456/300 | 0/0/0 | 0/0/0 | 74/34/15 | 616/457/359 |
| seed7-finite-near-original | 1615/14520 | 174242/159722 | 5128/8872 | 10090/5792/4110 | 28/20/17 | 0/0/0 | 617/218/151 | 656/401/269 |
| seed7-finite-near-turnover | 1615/14520 | 174242/159722 | 5128/8872 | 10090/5792/4110 | 28/20/17 | 0/0/0 | 617/218/151 | 656/401/269 |
| seed7-finite-near-adaptive | 1188/9560 | 179731/170171 | 3274/10726 | 5029/3265/2376 | 16/10/7 | 0/0/0 | 1223/589/380 | 2372/1942/1591 |
| seed7-finite-near-both | 1188/9560 | 179731/170171 | 3274/10726 | 5029/3265/2376 | 16/10/7 | 0/0/0 | 1223/589/380 | 2372/1942/1591 |
| seed7-finite-distant-original | 1725/14662 | 172357/157695 | 5166/8834 | 10706/6223/4352 | 2/0/0 | 72/15/3 | 382/82/44 | 434/248/171 |
| seed7-finite-distant-turnover | 1725/14662 | 172357/157695 | 5166/8834 | 10706/6223/4352 | 2/0/0 | 72/15/3 | 382/82/44 | 434/248/171 |
| seed7-finite-distant-adaptive | 1176/9390 | 179332/169942 | 3233/10767 | 5398/3484/2477 | 0/0/0 | 0/0/0 | 929/419/238 | 2391/2021/1621 |
| seed7-finite-distant-both | 1176/9390 | 179332/169942 | 3233/10767 | 5398/3484/2477 | 0/0/0 | 0/0/0 | 929/419/238 | 2391/2021/1621 |

Seed7 distant adaptive union 1725→1176, individual sum 14662→9390;
search moves 10706→5398 but no-new-sight fraction 6223/10706→3484/5398,
ordinary exploration 382→929. One original discovery tick293/drink295
disappears, all 7 kg remains. Near union1615→1188, individual14520→9560,
all 14 still drink. Seed12345 distant union1188→690, individual7064→3559;
zero discovery/drinks all modes. These are measured correlations,
not proof of a unique causal mechanism.

### Work, cargo and condition

| Scenario | Delivered/last tick | Full cargo ticks/max run | Voluntary/mandatory rest | All rejected actions | Capacity blocked/reopened | Mean condition/final zero/zero-condition agent-ticks |
| --- | --- | --- | --- | --- | --- | --- |
| repeat | 0/— | 0/0 | 209/0 | 0 | 0/4 | 0.000000/14/506 |
| demo-original | 13/36 | 150/16 | 0/0 | 9 | 0/0 | 0.998576/0/0 |
| demo-turnover | 13/36 | 150/16 | 0/0 | 9 | 0/0 | 0.998576/0/0 |
| demo-adaptive | 13/36 | 160/16 | 0/0 | 8 | 0/0 | 0.998576/0/0 |
| demo-both | 13/36 | 160/16 | 0/0 | 8 | 0/0 | 0.998576/0/0 |
| 12345-distant-original | 0/— | 0/0 | 0/337 | 0 | 0/0 | 0.271132/0/0 |
| 12345-distant-turnover | 0/— | 0/0 | 0/337 | 0 | 0/0 | 0.271132/0/0 |
| 12345-distant-adaptive | 39/182 | 2084/183 | 780/0 | 5 | 0/0 | 0.301875/0/0 |
| 12345-distant-both | 39/182 | 2084/183 | 780/0 | 5 | 0/0 | 0.301875/0/0 |
| seed7-finite-near-original | 120/165 | 3103/876 | 561/1848 | 8 | 0/0 | 0.000000/14/8329 |
| seed7-finite-near-turnover | 120/165 | 3103/876 | 561/1848 | 8 | 0/0 | 0.000000/14/8329 |
| seed7-finite-near-adaptive | 196/980 | 9684/860 | 5024/0 | 13 | 0/0 | 0.000000/14/8085 |
| seed7-finite-near-both | 196/980 | 9684/860 | 5024/0 | 13 | 0/0 | 0.000000/14/8085 |
| seed7-finite-distant-original | 88/88 | 1234/928 | 283/1987 | 6 | 0/0 | 0.000000/14/8962 |
| seed7-finite-distant-turnover | 88/88 | 1234/928 | 283/1987 | 6 | 0/0 | 0.000000/14/8962 |
| seed7-finite-distant-adaptive | 159/993 | 11216/846 | 5024/0 | 7 | 0/0 | 0.000000/14/8750 |
| seed7-finite-distant-both | 159/993 | 11216/846 | 5024/0 | 7 | 0/0 | 0.000000/14/8750 |

Seed7 near full cargo agent-ticks3103→9684, distant1234→11216 despite
delivery120→196 and88→159. Max run decreases but cumulative saturation
increases. All 14 zero condition in all eight seed7 modes. Seed12345
adaptive delivers39 instead of0 but adds2084 full cargo ticks, no drink.
Turnover alone changes water partitions, not these decisions.

| Scenario | Raw desired water ticks | Base selected water | Actual selected water | Selected explore | Any adaptive retry blocked ticks | Immediate reconsiderations |
| --- | --- | --- | --- | --- | --- | --- |
| repeat | 829 | 4 | 4 | 0 | 0 | 3/4 |
| demo-original | 47 | 47 | 47 | 196 | 0 | 14/14 |
| demo-turnover | 47 | 47 | 47 | 196 | 0 | 14/14 |
| demo-adaptive | 47 | 47 | 47 | 202 | 0 | 14/14 |
| demo-both | 47 | 47 | 47 | 202 | 0 | 14/14 |
| 12345-distant-original | 2800 | 2463 | 2463 | 0 | 0 | 0/0 |
| 12345-distant-turnover | 2800 | 2463 | 2463 | 0 | 0 | 0/0 |
| 12345-distant-adaptive | 2800 | 2800 | 1232 | 74 | 1568 | 0/0 |
| 12345-distant-both | 2800 | 2800 | 1232 | 74 | 1568 | 0/0 |
| seed7-finite-near-original | 12070 | 10132 | 10132 | 617 | 0 | 14/14 |
| seed7-finite-near-turnover | 12070 | 10132 | 10132 | 617 | 0 | 14/14 |
| seed7-finite-near-adaptive | 12088 | 11978 | 5059 | 1223 | 6766 | 14/14 |
| seed7-finite-near-both | 12088 | 11978 | 5059 | 1223 | 6766 | 14/14 |
| seed7-finite-distant-original | 12832 | 10709 | 10709 | 382 | 0 | 1/1 |
| seed7-finite-distant-turnover | 12832 | 10709 | 10709 | 382 | 0 | 1/1 |
| seed7-finite-distant-adaptive | 12936 | 12799 | 5398 | 929 | 7251 | 0/0 |
| seed7-finite-distant-both | 12936 | 12799 | 5398 | 929 | 7251 | 0/0 |

### Conservation and sample fragmentation

| Scenario | Total mass kg | Initial modeled sensible J | Max global/step error J | Initial/final/peak samples |
| --- | --- | --- | --- | --- |
| repeat | 1682 | 643148127.6 | 0/0 | 136/139/139 |
| demo-original | 1700 | 665215287 | 0/0 | 136/186/186 |
| demo-turnover | 1700 | 665215287 | 0/0 | 136/713/713 |
| demo-adaptive | 1700 | 665215287 | 0/0 | 136/187/187 |
| demo-both | 1700 | 665215287 | 0/0 | 136/714/714 |
| 12345-distant-original | 1724 | 668266413 | 0/0 | 136/136/136 |
| 12345-distant-turnover | 1724 | 668266413 | 0/0 | 136/136/136 |
| 12345-distant-adaptive | 1724 | 668266413 | 0/0 | 136/203/203 |
| 12345-distant-both | 1724 | 668266413 | 0/0 | 136/203/203 |
| seed7-finite-near-original | 1791 | 692985319.0999999 | 0/0 | 136/259/259 |
| seed7-finite-near-turnover | 1791 | 692985319.0999999 | 0/0 | 136/413/413 |
| seed7-finite-near-adaptive | 1791 | 692985319.0999999 | 0/0 | 136/347/347 |
| seed7-finite-near-both | 1791 | 692985319.0999999 | 0/0 | 136/501/501 |
| seed7-finite-distant-original | 1791 | 693278059.0999999 | 0/0 | 136/216/216 |
| seed7-finite-distant-turnover | 1791 | 693278059.0999999 | 0/0 | 136/227/227 |
| seed7-finite-distant-adaptive | 1791 | 693278059.0999999 | 0/0 | 136/304/304 |
| seed7-finite-distant-both | 1791 | 693278059.0999999 | 0/0 | 136/304/304 |

Exact per-material and total mass in all grid rows; recorded compensated
aggregate energy discrepancy zero at double precision, not proof of no
local rounding or whole-universe energy guarantee. Water identity, phase,
temperature reconciled; no automatic consolidation. Demo turnover
136→713/714 vs186/187; seed7 near136→413/501 vs259/347.

### Failure and contention

Stable ID136 drinks .5kg, 137 rejected; 12 mandatory rests, 14 actual zero
rate intervals and 14 biology calls, no loser relief/sequence. Failed actual
loss after committed drink: completedTick0, sequence1, retained .5kg, zero
cursor, no biology call or loss event. Failure before elapsed biology after
committed loss: completedTick0, sequence1, retained .4921875kg, cursor60000,
one positive loss, one rejected biology call, pending feedback. Halted
snapshots unchanged by subsequent tick/direct action. Injected synchronous
failures, not crash recovery.

### External elapsed and heap

| Scenario | Elapsed ms A/B | Heap after MiB A/B |
| --- | --- | --- |
| repeat | 19953/16160 | 20.03/20.96 |
| demo-original | 1475/1973 | 19.84/21.31 |
| demo-turnover | 34421/33756 | 41.87/43.95 |
| demo-adaptive | 2096/2442 | 42.83/46.05 |
| demo-both | 33426/33222 | 23.47/26.51 |
| 12345-distant-original | 865/858 | 31.64/22.55 |
| 12345-distant-turnover | 1419/1391 | 25.72/67.24 |
| 12345-distant-adaptive | 1104/1105 | 34.69/32.28 |
| 12345-distant-both | 1817/1837 | 28.51/45.04 |
| seed7-finite-near-original | 7818/7551 | 26.91/18.63 |
| seed7-finite-near-turnover | 19312/21041 | 28.49/23.29 |
| seed7-finite-near-adaptive | 6223/6923 | 31.59/30.92 |
| seed7-finite-near-both | 16180/17463 | 39.64/43.16 |
| seed7-finite-distant-original | 6473/4463 | 39.66/45.30 |
| seed7-finite-distant-turnover | 13970/14397 | 42.17/47.10 |
| seed7-finite-distant-adaptive | 5667/9190 | 52.95/50.73 |
| seed7-finite-distant-both | 11874/14588 | 51.51/52.34 |

Includes observer, snapshot serialization and generation; shared CI, no
isolated production overhead or peak heap claim. Adjacent sampling costly.
Existing main suite already contains extended matrix; left untouched.

### Complete snapshot digests

- repeat: a782029c2b6d5c592e65fa2c230b1fd29c74ae28e9e3b6f40c477e1908db1077
- demo-original: c7942d6d030d6fe2a69c30d258337d04aaec0b1c9a36e6b66e33a790da9190c8
- demo-turnover: 7f4099fc5ea7bf5a6ebbdef277494822423c0354ab078880605f3e344ab7f4ef
- demo-adaptive: 0b458cc83174f5e0d37263d139e741e3f31aa421914760baa96b19f53285244a
- demo-both: cb3bf1ecfe75e3e7d14c6ef82a7b79afb51a893e991ec98492f6d99348df79ed
- 12345-distant-original: ca2caa7f2d04b3d27d74c311c378824ca6a1ba56c0a35341953094c5535fa9cf
- 12345-distant-turnover: 9f2c1f8a0b6fb9984eef806e6de79a7f096784221f6f9f299995105de4821457
- 12345-distant-adaptive: 2e6490654144f619e52f8c6883fcdfb3e0ccf45e396e835c88d1f579bc0146aa
- 12345-distant-both: 249ba0375ce31d3bfd7fc6ec7bfbe82d29322cfc94dcae6e5ef2100bfb4dcf48
- seed7-finite-near-original: e2125b867afa4ab72fe6084d4051c9c6af238d9658f12cd899fe84b7899798ff
- seed7-finite-near-turnover: eeb097379c3ab9b5b3e3f70401dca667a779fa4ce2c4b4723462a3b39109982d
- seed7-finite-near-adaptive: 81ba57538231a8173b65ac634e7a3d2120c7761c6822ca560e4e0c96a678a820
- seed7-finite-near-both: f2f5c4dfd470cd0aa7346f6ec1f7ef6c69136c31460caf9ddc660efdf74bed6e
- seed7-finite-distant-original: c901c10d5a43ca30c22d32673c1cf764f1b298a91abaaecf97f8c44a90bc9b1f
- seed7-finite-distant-turnover: 0511680e77da2e8e3915037a270048cc8fb7158748642b54c5d16944a2251d85
- seed7-finite-distant-adaptive: 7d726f8b6cbfd8e6d76cb732cbe1778add00e839c3bc167bf328912a1f023915
- seed7-finite-distant-both: b2f4a5121da23050f5894dd575403f8ead78f1870c06c6f123c59946b4f90232

### Reproduce

    npm ci
    npx tsc -p tsconfig.sim.json
    node --test tests/integrated-survival-audit.test.mjs
    node scripts/benchmark-survival.mjs
    node scripts/benchmark-survival.mjs --repeat
    node scripts/benchmark-survival.mjs --extended
    npm test
    npm run build

Full individual measurements emitted as GAIA_INTEGRATED_SURVIVAL JSON.
No full World restore. Long runs verify completed boundaries, not all
actual intermediate calls. Short calls and fail-stop fixtures establish
adjacent behavior. Existing standalone auditors and production unchanged.
No unfinished feature branch used.

