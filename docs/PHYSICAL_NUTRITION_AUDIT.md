# Independent physical nutrition audit — Sprint 007

Base 5f807de. Separate observer for the current six-material catalog,
sucrose-crystal-v1 and sucrose-digesting-omnivore-v1 only. No production
changes, no alteration of legacy consumption or turnover auditors. They
remain fail-closed on sucrose; no filtered snapshot supplied to them.
The new observer pins the six cp values and phase assumptions; a catalog
change requires explicit review. It checks registered empty owners,
dual food/potable registrations, actual indexed samples, capacities and
joint sequence/revision bound. Other resource owners can hold sucrose
or water without authorization. The caller provides registry and actual
receipt or observed exception; no proof of potability, access or safety.

Adjacent feed/drink/loss boundaries independently reconstruct all samples,
whole IDs and final split, current revision, request/receipt attribution,
mapped and actual relief, integer carry and the complete physiological
authority successor. Exact per-sample values and grid transfers; aggregate
mass/energy tolerance 1e-12 relative (floor 1), measured fixtures exact
mass. Safe aggregate grid per involved owner, not arbitrary scale. All matching
registered source samples must be grid-aligned for this audit, even when
not selected by a particular request; this is a deliberately narrower
scope than the production planner. Unrelated non-grid samples are permitted.
Time verification uses pure advanceBiology, not independent equations.
No energy store exists: gross and dietary reference values independently
derived from the SAME sucrose mass, not additive. Zero metabolic credit
and complete state equality excluding the expected changes disallow
ingestion energy/work/heat credit. No chemical conversion, digestion or
implicit removal of retained food.

## World feeding acceptance (future, not verified)

Opt-in finite explicitly registered food source, stable entity ID, reachable
position, supported solid phase, profile, temperature, purity/access
authorization. Register eligible bodies and finite digestive reservoirs in
the same PhysicalConsumption instance as drinking/turnover. Explicit
unrelated material/owners including mixed-source registration. No material
spawn or replenishment without accounted transaction. Disabled mode
snapshot compatibility and old audits unchanged.

Each pre-action observation exposes only visible food opportunities,
appropriate profile and actual availability; memory bounded, stale/absent
and depleted evidence handled. No food-source lookup from hidden stock,
no unobserved target, own capacity/eligibility only. Distinguish first
sighting, first dose-sized eligible sighting, unknown food search, known
approach, request, actual commit and positive hunger relief. Geographic
novelty and revisits use the existing exact observer metrics, not shared
knowledge. Zero sight permits same-tile feeding only, no blind navigation.
Discovery selection remains search-only, respects retries and mandatory rest.

Stable ID contention, proximity/access/profile, actual inventory revision
and capacity checked at action resolution. One actual action per tick;
feed or drink, not both. Capture adjacent actual paired snapshots before
and after feeding, including rejected requests. Independently verify
transfer, receipt/event identity (kind,agent,sequence), relief and exactly
one sequence advance for that kind. No receipt application a second time.
Turnover follows committed action, then elapsed biology once using actual
activity, then adaptive feedback once. Actual positive hunger relief is
food success; zero relief commit is not satisfaction; movement, known
approach and rejection are not relief. Forced rest not unsuccessful
search debit. Water loss cannot reduce digestive mass or change feeding
cursor. Separate reference energy metadata, never add gross and dietary
values or treat as stored metabolic/sensible energy.

Test accessible/distant, unobserved, depleted/subdose, invalid profile,
ineligible body, full digestive capacity, zero relief, multiple samples
at different temperatures, dual-source registry, cross-kind stale revision,
stable ID contention, actual rollback and failure after commit before
turnover/time/feedback. Halted worlds reject retries and retain committed
earlier phases; no whole-tick atomicity/full restore/crash-safety claim.
Compare matched seeds, all 14 agents, time, perception, memory, finite
water/food supply, rates, temperatures, flags. Include discovery on/off,
adaptive on/off, turnover on/off, food disabled/enabled. Report food/water
discovery/approach/commits/relief separately, digestive saturation, cargo
saturation/delivery, zero condition, geographic novelty and retry blocked
ticks. No assertion of viability merely from hunger relief. Require exact
snapshot reproduction and adjacent audit in short fixtures; longer completed
tick reconciliation is distinct. Historical three-agent deprivation
remains separate from full-population scenarios.

Future digestion/metabolism requires actual balanced species and elemental
C/H/O (and N/others where relevant), stoichiometry, limiting reactants,
finite water for sucrose hydrolysis, oxygen for oxidation, explicit
products and waste, temperature/phase and sensible heat, chemical energy
reference convention, work/heat/external exchange and actual energy store
deltas. Do not infer conversion from dietary or combustion reference.
Audit each atomic transformation boundary separately with mass/element
and energy balances, then transport/absorption and biological progression.
No digestion, absorption, waste chemistry or physiological realism implied.

## Discovery benchmark

Reuses unmodified integrated survival auditor on nutrition-disabled World
with discovery/adaptive/turnover flags explicit in report. The previous
observer supports current discovery-enabled World (merged integration
already exercised it). Geographic and physical accounting are independent
of policy. No new verification of internal discovery plan transitions;
those belong to existing World lifecycle tests. Completed-tick only.
Seed12345 200 ticks and seed7 near/distant 1000 ticks all eight flag
combinations; extended capture optional after measurement.

## Actual measured baseline (2026-12-01)

Combined main [CI 46564537837](https://github.com/botsie02-lgtm/gaia/actions/runs/46564537837):
375/375 passed, no failures/skips, TypeScript/Vite build. PRs #36–#39 merged.
Initial audit commit 8ca6da2: [push CI 46565437478](https://github.com/botsie02-lgtm/gaia/actions/runs/46565437478)
383/383 passed, no failures/skips, TypeScript/Vite build. Includes one-time
extended capture. All 24 independently measured World snapshot digests
match the reviewed 56-row WORLD_DISCOVERY_MEASUREMENTS.json subset
(commit b5c2762); the 200-tick hashes additionally match merged main's
mandatory World discovery test. No nutrition registered in these Worlds.

### Finite sucrose reproduction

Same inputs as Biology: sucrose .125 kg @15 C and .25 kg @35 C, water
.5 kg @20 C, wood 2 kg @35 C. Two eligible agents, capacity .5 kg each,
hunger .75, synthetic coefficient2/kg. Actual adjacent observations:

| Attempt | Agent | Sequence | Status | Committed kg | Mapped/actual relief | Source kg | Digestive 2/3 kg | Gross/dietary J | Metabolic J | Revision |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | 2 | 1 | committed | 0.1875 | 0.375/0.375 | 0.1875 | 0.1875/0 | 3091875/3000000 | 0 | 1 |
| 2 | 3 | 1 | rejected | 0 | 0/0 | 0.1875 | 0.1875/0 | 0/0 | 0 | 1 |
| 3 | 3 | 1 | committed | 0.125 | 0.25/0.25 | 0.0625 | 0.1875/0.125 | 2061250/2000000 | 0 | 2 |
| 4 | 2 | 2 | committed | 0.0625 | 0.125/0.125 | 0 | 0.25/0.125 | 1030625/1000000 | 0 | 3 |
| 5 | 3 | 2 | rejected | 0 | 0/0 | 0 | 0.25/0.125 | 0/0 | 0 | 3 |

All committed and rejected outcomes match Biology's five-attempt trace.
Final agent2 digestive .25 kg/sequence2/hunger .25, agent3 .125 kg/sequence1/
hunger .5; both drink sequences zero. Transfer identities: whole ID1
(.125 kg at15 C), split ID2→5 (.0625 kg at35 C); split ID2→6 (.125 kg
at35 C); whole ID2 (.0625 kg at35 C). Initial/final mass by material
wood2/water.5/sucrose.375 kg, total 2.875 kg. Modeled
sensible energy 1800876.4 J unchanged, max discrepancy
0 J; live samples4→6. Reference content gross6183750 J,
dietary6000000 J, neither credited as energy, actual metabolic credit0 J.
Repeated independently generated paired states identical; hash 34238f57bf3910b6123b01ed3e02c1f574f0bf17aee62b53d983c58fd274e6ff.

Contention fixture one .125 kg dose: agent2 commits,
agent3 stale request rejects, fresh retry rejects for
exhaustion. Winner retains0.125 kg, loser retains0,
loser sequence0/hunger .75; revision1. No policy or World scheduling
claim for this standalone sequential fixture.

### Mixed authority and paired continuation

One body, initial .5 kg sucrose and .5 kg water, unrelated wood2 kg.
Feeding .125 kg/relief2 per kg, drinking .25 kg/relief1 per kg, water
loss250000 mg/h. Actual adjacent boundaries, selected intermediate and
final results:

| Boundary | Revision | Feed/drink sequence | Through ms | Carry | Hunger/thirst | Body/digestive/waste kg |
| --- | --- | --- | --- | --- | --- | --- |
| feed | 1 | 1/0 | 0 | 0 | 0.5/0.75 | 0/0.125/0 |
| drink | 2 | 1/1 | 0 | 0 | 0.5/0.5 | 0.25/0.125/0 |
| loss-1s | 2 | 1/1 | 1000 | 256000000000 | 0.5/0.5 | 0.25/0.125/0 |
| continued | 6 | 2/2 | 7200000 | 0 | 0.29000000000000004/0.32999999999999996 | 0/0.25/0.5 |

After one second loss (no movement) serialize and restore paired snapshots
with carry256000000000; reject duplicate feed/drink/interval on both.
Continuation: loss .25 kg through3600000 ms; elapsed biology3600s once;
feed .125 kg sequence2, drink .25 kg sequence2, loss .25 kg through7200000
ms. All four actual continuation receipts and final snapshots identical.
Initial/final total3 kg, sensible 1845539.65 J, gross
8245000 J, dietary8000000 J, samples3→6. Final food .25 kg source,
.25 kg digestive; potable/body/waste0/0/.5 kg. Both cursors2, revision6,
final carry0. Hash 270bc11714d32e14582c59e8c23a8cadce7f1bf9dd1572412b2f4a2d8fb713c2. Separate physiology authority, no
digestion, no full World restore.

### Rejection and negative controls

Observed exceptions and byte-equal adjacent state for insufficient,
exhausted, full reservoir, duplicate/future and stale requests, unsupported
food profile, unregistered source, ineligible individual, invalid mass,
invalid reserved source owner, real staged whole transfer then split
allocator failure. Invalid biological registration and liquid sucrose
initialization reject. Dual food/potable registration selects only
appropriate material; full digestive capacity stays full over time.
Clamped relief and zero-coefficient physical feeding retain matter.
All six catalog materials and unrelated sucrose/water accounted.
Negative controls reject forged energy credit, sum of gross+dietary as
dietary value, false relief/profile, false rejection, changed temperature,
missing owner and changed drinking cursor. Old auditor rejects sucrose.

### Independent discovery comparison

O original, A adaptive only, D discovery only, AD both; +T turnover.
14 agents, physical, 300s/tick, range2/memory32, .5 kg water dose,
1 kg body capacity, 1.6 relief/kg, rate500000 mg/hour when enabled.
Seed7 near (26,17) 7kg@20C, distant (1,0) 7kg@30C, 1000 ticks,
default biology. Seed12345 distant (0,0) 20kg@30C, 200 ticks, initial
thirst .95. Thermal off, event capacity256. All World rows nutrition
disabled. Ranges only among actual events; dash means none.

| Scenario | Mode | Discoverers/drinkers | First available/first drink range | Commits/rejected | Relief | Source/body/waste kg | Delivered/last tick | Full cargo ticks/max run | Mean/zero condition |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| seed7-finite-near | O | 14/14 | 1–17 / 54–84 | 14/0 | 5.893333 | 0/7/0 | 120/165 | 3103/876 | 0.000000/14 |
| seed7-finite-near | O+T | 14/14 | 1–17 / 54–84 | 14/0 | 5.893333 | 0/0/7 | 120/165 | 3103/876 | 0.000000/14 |
| seed7-finite-near | A | 14/14 | 1–17 / 54–84 | 14/0 | 5.753333 | 0/7/0 | 196/980 | 9684/860 | 0.000000/14 |
| seed7-finite-near | A+T | 14/14 | 1–17 / 54–84 | 14/0 | 5.753333 | 0/0/7 | 196/980 | 9684/860 | 0.000000/14 |
| seed7-finite-near | D | 14/14 | 1–17 / 54–84 | 14/0 | 5.893333 | 0/7/0 | 120/165 | 3103/876 | 0.000000/14 |
| seed7-finite-near | D+T | 14/14 | 1–17 / 54–84 | 14/0 | 5.893333 | 0/0/7 | 120/165 | 3103/876 | 0.000000/14 |
| seed7-finite-near | AD | 14/14 | 1–17 / 54–84 | 14/0 | 5.753333 | 0/7/0 | 208/959 | 10529/802 | 0.000000/14 |
| seed7-finite-near | AD+T | 14/14 | 1–17 / 54–84 | 14/0 | 5.753333 | 0/0/7 | 208/959 | 10529/802 | 0.000000/14 |
| seed7-finite-distant | O | 1/1 | 293–293 / 295–295 | 1/0 | 0.800000 | 6.5/0.5/0 | 88/88 | 1234/928 | 0.000000/14 |
| seed7-finite-distant | O+T | 1/1 | 293–293 / 295–295 | 1/0 | 0.800000 | 6.5/0/0.5 | 88/88 | 1234/928 | 0.000000/14 |
| seed7-finite-distant | A | 0/0 | — / — | 0/0 | 0.000000 | 7/0/0 | 159/993 | 11216/846 | 0.000000/14 |
| seed7-finite-distant | A+T | 0/0 | — / — | 0/0 | 0.000000 | 7/0/0 | 159/993 | 11216/846 | 0.000000/14 |
| seed7-finite-distant | D | 8/8 | 127–994 / 129–996 | 8/0 | 6.400000 | 3/4/0 | 88/88 | 3707/928 | 0.000000/14 |
| seed7-finite-distant | D+T | 8/8 | 127–994 / 129–996 | 8/0 | 6.400000 | 3/0.2919921875/3.7080078125 | 88/88 | 3707/928 | 0.000000/14 |
| seed7-finite-distant | AD | 0/0 | — / — | 0/0 | 0.000000 | 7/0/0 | 187/977 | 11225/740 | 0.000000/14 |
| seed7-finite-distant | AD+T | 0/0 | — / — | 0/0 | 0.000000 | 7/0/0 | 187/977 | 11225/740 | 0.000000/14 |
| distant | O | 0/0 | — / — | 0/0 | 0.000000 | 20/0/0 | 0/— | 0/0 | 0.271132/0 |
| distant | O+T | 0/0 | — / — | 0/0 | 0.000000 | 20/0/0 | 0/— | 0/0 | 0.271132/0 |
| distant | A | 0/0 | — / — | 0/0 | 0.000000 | 20/0/0 | 39/182 | 2084/183 | 0.301875/0 |
| distant | A+T | 0/0 | — / — | 0/0 | 0.000000 | 20/0/0 | 39/182 | 2084/183 | 0.301875/0 |
| distant | D | 2/2 | 41–43 / 43–45 | 3/0 | 1.806667 | 18.5/1.5/0 | 7/159 | 185/108 | 0.328516/0 |
| distant | D+T | 2/2 | 41–43 / 43–45 | 3/0 | 1.806667 | 18.5/0/1.5 | 3/115 | 220/108 | 0.327436/0 |
| distant | AD | 0/0 | — / — | 0/0 | 0.000000 | 20/0/0 | 51/190 | 2097/176 | 0.301875/0 |
| distant | AD+T | 0/0 | — / — | 0/0 | 0.000000 | 20/0/0 | 51/190 | 2097/176 | 0.301875/0 |

Movement cells moves/no-new-sight/revisited endpoint. Pre-action sight
is associated with movement, not caused by that movement. Retry blocked
means any adaptive evaluation blocked, not necessarily only search.

| Scenario | Mode | Union/individual sight | Observed/repeated tiles | Unknown water | Known water | Unknown food | Explore | Other | Retry blocked |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| seed7-finite-near | O | 1615/14520 | 174242/159722 | 10090/5792/4110 | 28/20/17 | 0/0/0 | 617/218/151 | 656/401/269 | 0 |
| seed7-finite-near | O+T | 1615/14520 | 174242/159722 | 10090/5792/4110 | 28/20/17 | 0/0/0 | 617/218/151 | 656/401/269 | 0 |
| seed7-finite-near | A | 1188/9560 | 179731/170171 | 5029/3265/2376 | 16/10/7 | 0/0/0 | 1223/589/380 | 2372/1942/1591 | 6766 |
| seed7-finite-near | A+T | 1188/9560 | 179731/170171 | 5029/3265/2376 | 16/10/7 | 0/0/0 | 1223/589/380 | 2372/1942/1591 | 6766 |
| seed7-finite-near | D | 1767/20663 | 176489/155826 | 10081/4682/2510 | 24/16/14 | 0/0/0 | 617/218/151 | 664/405/273 | 0 |
| seed7-finite-near | D+T | 1767/20663 | 176489/155826 | 10081/4682/2510 | 24/16/14 | 0/0/0 | 617/218/151 | 664/405/273 | 0 |
| seed7-finite-near | AD | 1455/9961 | 181221/171260 | 5023/3205/2100 | 18/12/10 | 3/2/0 | 1243/664/425 | 2325/1877/1513 | 6771 |
| seed7-finite-near | AD+T | 1455/9961 | 181221/171260 | 5023/3205/2100 | 18/12/10 | 3/2/0 | 1243/664/425 | 2325/1877/1513 | 6771 |
| seed7-finite-distant | O | 1725/14662 | 172357/157695 | 10706/6223/4352 | 2/0/0 | 72/15/3 | 382/82/44 | 434/248/171 | 0 |
| seed7-finite-distant | O+T | 1725/14662 | 172357/157695 | 10706/6223/4352 | 2/0/0 | 72/15/3 | 382/82/44 | 434/248/171 | 0 |
| seed7-finite-distant | A | 1176/9390 | 179332/169942 | 5398/3484/2477 | 0/0/0 | 0/0/0 | 929/419/238 | 2391/2021/1621 | 7251 |
| seed7-finite-distant | A+T | 1176/9390 | 179332/169942 | 5398/3484/2477 | 0/0/0 | 0/0/0 | 929/419/238 | 2391/2021/1621 | 7251 |
| seed7-finite-distant | D | 1768/21187 | 175821/154634 | 10257/4653/2385 | 16/0/0 | 402/205/87 | 394/84/44 | 451/259/177 | 0 |
| seed7-finite-distant | D+T | 1768/21187 | 175821/154634 | 10257/4653/2385 | 16/0/0 | 402/205/87 | 394/84/44 | 451/259/177 | 0 |
| seed7-finite-distant | AD | 1489/10523 | 180742/170219 | 5375/3343/2122 | 0/0/0 | 0/0/0 | 1109/559/312 | 2193/1825/1507 | 7247 |
| seed7-finite-distant | AD+T | 1489/10523 | 180742/170219 | 5375/3343/2122 | 0/0/0 | 0/0/0 | 1109/559/312 | 2193/1825/1507 | 7247 |
| distant | O | 1188/7064 | 34227/27163 | 2463/317/166 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0 |
| distant | O+T | 1188/7064 | 34227/27163 | 2463/317/166 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0 |
| distant | A | 690/3559 | 36064/32505 | 1232/456/300 | 0/0/0 | 0/0/0 | 74/34/15 | 616/457/359 | 1568 |
| distant | A+T | 690/3559 | 36064/32505 | 1232/456/300 | 0/0/0 | 0/0/0 | 74/34/15 | 616/457/359 | 1568 |
| distant | D | 1724/8481 | 35229/26748 | 2285/311/175 | 4/2/0 | 12/2/1 | 65/9/0 | 38/23/19 | 0 |
| distant | D+T | 1731/8623 | 35229/26606 | 2353/323/182 | 4/2/0 | 0/0/0 | 61/8/0 | 14/5/2 | 0 |
| distant | AD | 1020/4017 | 36168/32151 | 1232/425/294 | 0/0/0 | 0/0/0 | 72/32/18 | 615/453/393 | 1568 |
| distant | AD+T | 1020/4017 | 36168/32151 | 1232/425/294 | 0/0/0 | 0/0/0 | 72/32/18 | 615/453/393 | 1568 |

All 24 rows conserved per-material/total mass exactly, zero compensated
aggregate energy error at recorded precision. External timing includes
diagnostics and snapshotting, not isolated production performance.

| Scenario | Mode | Total kg | Max global/step error J | Samples initial/final | Elapsed ms |
| --- | --- | --- | --- | --- | --- |
| seed7-finite-near | O | 1791 | 0/0 | 136/259 | 6154 |
| seed7-finite-near | O+T | 1791 | 0/0 | 136/413 | 16859 |
| seed7-finite-near | A | 1791 | 0/0 | 136/347 | 7281 |
| seed7-finite-near | A+T | 1791 | 0/0 | 136/501 | 20179 |
| seed7-finite-near | D | 1791 | 0/0 | 136/262 | 8979 |
| seed7-finite-near | D+T | 1791 | 0/0 | 136/416 | 19360 |
| seed7-finite-near | AD | 1791 | 0/0 | 136/365 | 7381 |
| seed7-finite-near | AD+T | 1791 | 0/0 | 136/519 | 16889 |
| seed7-finite-distant | O | 1791 | 0/0 | 136/216 | 3664 |
| seed7-finite-distant | O+T | 1791 | 0/0 | 136/227 | 7315 |
| seed7-finite-distant | A | 1791 | 0/0 | 136/304 | 4757 |
| seed7-finite-distant | A+T | 1791 | 0/0 | 136/304 | 8766 |
| seed7-finite-distant | D | 1791 | 0/0 | 136/230 | 5273 |
| seed7-finite-distant | D+T | 1791 | 0/0 | 136/312 | 9869 |
| seed7-finite-distant | AD | 1791 | 0/0 | 136/329 | 5717 |
| seed7-finite-distant | AD+T | 1791 | 0/0 | 136/329 | 9879 |
| distant | O | 1724 | 0/0 | 136/136 | 1351 |
| distant | O+T | 1724 | 0/0 | 136/136 | 2077 |
| distant | A | 1724 | 0/0 | 136/203 | 1683 |
| distant | A+T | 1724 | 0/0 | 136/203 | 2651 |
| distant | D | 1724 | 0/0 | 136/150 | 1755 |
| distant | D+T | 1724 | 0/0 | 136/180 | 2873 |
| distant | AD | 1724 | 0/0 | 136/206 | 1457 |
| distant | AD+T | 1724 | 0/0 | 136/206 | 2185 |

Distant seed7 D improves 1→8 drinkers, union1725→1768, cumulative cargo
1234→3707. AD improves geographic coverage over A (1176→1489) but
still no water discovered or consumed, all7 kg remains, full cargo11225,
retry blocked7247 agent-ticks; all14 zero condition. Nearby all14 drink;
AD delivers208 vs O120, full cargo10529 vs3103. Seed12345 D first drink43,
2 drinkers/3 commits, source18.5 kg; AD still zero. Turnover changes
D search/delivery/condition in seed12345, not seed7 decisions. These
correlations do not establish cooldown as sole cause or survival.
Do not freeze the failure as a desired invariant. Future Intelligence
should recover consumption while respecting local evidence and physical
constraints; feeding must not hide water-discovery regressions.

### Snapshot digests

- seed7-finite-near O: e2125b867afa4ab72fe6084d4051c9c6af238d9658f12cd899fe84b7899798ff
- seed7-finite-near O+T: eeb097379c3ab9b5b3e3f70401dca667a779fa4ce2c4b4723462a3b39109982d
- seed7-finite-near A: 81ba57538231a8173b65ac634e7a3d2120c7761c6822ca560e4e0c96a678a820
- seed7-finite-near A+T: f2f5c4dfd470cd0aa7346f6ec1f7ef6c69136c31460caf9ddc660efdf74bed6e
- seed7-finite-near D: 0c204e91554a379b09515445c157abc29bf4bb6ee67bc6effc0f6f37dc7cc7de
- seed7-finite-near D+T: 69990790584592b74a640ed64d05d61b0ca93e51c3c342b1208f448d31c48e2f
- seed7-finite-near AD: b7a5cb2d73300f5b47160c1845b08ac1ab79a6bebf2b7b30df385f03969b8916
- seed7-finite-near AD+T: 04f89722c690712a8d7ec07bceb1f534273889ca5b0bc81922b6c0964b80b077
- seed7-finite-distant O: c901c10d5a43ca30c22d32673c1cf764f1b298a91abaaecf97f8c44a90bc9b1f
- seed7-finite-distant O+T: 0511680e77da2e8e3915037a270048cc8fb7158748642b54c5d16944a2251d85
- seed7-finite-distant A: 7d726f8b6cbfd8e6d76cb732cbe1778add00e839c3bc167bf328912a1f023915
- seed7-finite-distant A+T: b2f4a5121da23050f5894dd575403f8ead78f1870c06c6f123c59946b4f90232
- seed7-finite-distant D: 7fba49dfe534346622ce79dbec4b6da63cafeaa3b43948ab534615f90b146b92
- seed7-finite-distant D+T: c4a6a467ca9876c1abbd7ec04a1f1906b808dd555367b48bde2a72b19286e7cd
- seed7-finite-distant AD: 219f77af91ff114e8bd3aa9e16627426b6630130e332f0cfc426af574368194b
- seed7-finite-distant AD+T: 2efc7787eb533c4d177d52dc20728014b792555527abfba9f3b6592db9761b15
- distant O: ca2caa7f2d04b3d27d74c311c378824ca6a1ba56c0a35341953094c5535fa9cf
- distant O+T: 9f2c1f8a0b6fb9984eef806e6de79a7f096784221f6f9f299995105de4821457
- distant A: 2e6490654144f619e52f8c6883fcdfb3e0ccf45e396e835c88d1f579bc0146aa
- distant A+T: 249ba0375ce31d3bfd7fc6ec7bfbe82d29322cfc94dcae6e5ef2100bfb4dcf48
- distant D: 84605464cafbf585625a53ddee422273a558631a03015ddec681845b3563643d
- distant D+T: 5443a5b983d2222cfa45f585356f06f0d64c75cd6c74e332361f45b60464ba09
- distant AD: de17307c9452248fe1e27f04199c2f407ffd66fd2dc7193aed486b2fbc5d6e7b
- distant AD+T: 1fca4d1f41147e496a4990fdb6055f5479056189dd9f9d87287e5bce5383b9a3

### Reproduction

    npm ci
    npx tsc -p tsconfig.sim.json
    node --test tests/physical-nutrition-audit.test.mjs
    node scripts/benchmark-nutrition.mjs
    node scripts/benchmark-nutrition.mjs --discovery
    node scripts/benchmark-nutrition.mjs --extended
    npm test
    npm run build

Extended capture is removed from mandatory CI; all 16 long rows remain
reproducible. Existing production and audit algorithms unchanged. No
unfinished World feeding/Intelligence/Chemistry branch used. No claims
of autonomous feeding verification or chemical/metabolic transformation.

