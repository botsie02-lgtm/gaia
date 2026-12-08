# Sprint 014 — Resource reacquisition reliability (separate Intelligence track)

Base 0f39bbcb86194bc7749653ba2a1fc169c2fef70a, actual main CI
[47969075273](https://github.com/botsie02-lgtm/gaia/actions/runs/47969075273), job
147150237708, 717/717, zero failures/skips/cancellations, both syntax gates,
typecheck and build. No existing equivalent branch found; branch
feat/resource-reacquisition-reliability. Separate from ICCC #91. No
production policy, World, physical authority or prior M/L/L72 activation.

## Recovered actual results

Re-read all 63 GAIA_LONG_SURVIVAL checkpoint records from the post-merge
main job. The 24 final rows below are derived from individual actual
positive receipts and firstSight, not aggregate extrapolation. F/W pairs.
Never sight = firstSight null; seen no positive = firstSight present and
positive==0; once/repeat = one / at least two positive receipts. Both/repeat
both are distinct individuals. These are historical matched partial-controller
experiments, not new World measurements. All rows have 14 individuals.
Cumulative checkpoints not summed. See LONG_DURATION_SURVIVAL_RELIABILITY
for complete gaps, classification, stock and cargo tables.

| Scenario | ticks | mode | Never sight F/W | Seen no positive F/W | Once F/W | Repeat F/W | Both/repeat both | Mean/min condition |
|---|---:|---|---|---|---|---|---|---|
| development-31415-separated | 1000 | M | 0/4 | 0/5 | 11/4 | 3/1 | 5/0 | 0.361628/0.194550 |
| development-31415-separated | 1000 | L | 0/3 | 0/3 | 9/5 | 5/3 | 8/1 | 0.425393/0.241627 |
| development-31415-separated | 1000 | L72 | 0/3 | 0/6 | 13/3 | 1/2 | 5/0 | 0.367993/0.183130 |
| development-31415-reversed | 1000 | M | 4/0 | 5/0 | 5/1 | 0/13 | 5/0 | 0.659299/0.466598 |
| development-31415-reversed | 1000 | L | 3/0 | 3/0 | 8/1 | 0/13 | 8/0 | 0.714261/0.433318 |
| development-31415-reversed | 1000 | L72 | 3/0 | 6/0 | 5/2 | 0/12 | 5/0 | 0.660793/0.399353 |
| development-near-both-42 | 1000 | M | 0/0 | 0/0 | 3/0 | 11/14 | 14/11 | 0.906139/0.767769 |
| development-near-both-42 | 1000 | L | 0/0 | 0/0 | 3/0 | 11/14 | 14/11 | 0.891921/0.597025 |
| development-near-both-42 | 1000 | L72 | 0/0 | 0/0 | 2/1 | 12/13 | 14/12 | 0.889855/0.500865 |
| regression-8080-separated | 1000 | M | 0/5 | 0/0 | 9/5 | 5/4 | 9/1 | 0.461843/0.239227 |
| regression-8080-separated | 1000 | L | 0/5 | 0/0 | 11/7 | 3/2 | 9/1 | 0.402182/0.190687 |
| regression-8080-separated | 1000 | L72 | 0/3 | 0/0 | 10/10 | 4/1 | 11/0 | 0.432854/0.273257 |
| regression-8080-reversed | 1000 | M | 5/0 | 0/0 | 9/3 | 0/11 | 9/0 | 0.694307/0.462901 |
| regression-8080-reversed | 1000 | L | 6/0 | 0/0 | 8/3 | 0/11 | 8/0 | 0.640852/0.406340 |
| regression-8080-reversed | 1000 | L72 | 5/0 | 0/0 | 9/4 | 0/10 | 9/0 | 0.621564/0.467819 |
| regression-73-distant-both | 600 | M | 13/13 | 0/0 | 1/1 | 0/0 | 1/0 | 0.477318/0.463125 |
| regression-73-distant-both | 600 | L | 10/10 | 0/0 | 4/4 | 0/0 | 4/0 | 0.506268/0.463125 |
| regression-73-distant-both | 600 | L72 | 13/13 | 0/0 | 1/1 | 0/0 | 1/0 | 0.466196/0.463125 |
| validation-1777-separated | 600 | M | 1/11 | 0/0 | 13/3 | 0/0 | 2/0 | 0.609587/0.555325 |
| validation-1777-separated | 600 | L | 0/11 | 0/0 | 14/3 | 0/0 | 3/0 | 0.598273/0.541525 |
| validation-1777-separated | 600 | L72 | 0/11 | 0/0 | 14/3 | 0/0 | 3/0 | 0.610964/0.508125 |
| validation-27183-reversed | 600 | M | 10/1 | 0/0 | 4/7 | 0/6 | 3/0 | 0.763535/0.489125 |
| validation-27183-reversed | 600 | L | 8/1 | 1/0 | 5/8 | 0/5 | 5/0 | 0.778586/0.463125 |
| validation-27183-reversed | 600 | L72 | 9/0 | 0/0 | 5/7 | 0/7 | 5/0 | 0.794137/0.638125 |

At 1000 ticks seed31415 separated M has four never-seen water individuals
and five who saw water but received no positive water relief; L has three
and three, L72 three and six. Thus increasing survey budget can change
post-sight conversion independently of first discovery. Reversed shows
the corresponding food pattern. At 8080 separated M/L nine both and L72
eleven, but only one repeat-water individual in L72 vs four/two and zero
repeat-both vs one/one. At 73 distant-both 600, 13/10/13 individuals never
saw either resource; all who saw obtained at least one positive receipt,
none repeat both. At new validation 1777 all variants have eleven never
seeing water, none repeated food/water; 27183 L one seen-but-no-positive
food individual; no repeated both. Do not rebrand previous validation seeds
as new holdouts. Near-both 42 has all 14 both and 11/11/12 repeat both,
but worse minimum condition under L/L72. Previous scarcity fixture
2574/2587 scarce urgent agent-ticks, zero capacity: inadequate as independent
positive capacity control. No sustainable metabolism in old harness.

FirstSight and previous urgent unseen/seen-no-route counts do NOT distinguish
retained stale, absent marker, evicted, or currently visible disconnected
terrain. The old logs cannot reconstruct those distinctions. This is the
specific evidence gap motivating the new tests.

## New observer-only investigation (original preregistration; actual results below)

tests/resource-reacquisition-reliability.test.mjs adds two tests, expected
719 total before actual CI verification. No edits to predecessor tests.
A controlled one-agent near-both scenario uses real existing executor twice
to fill .125 kg digestive food and .5 kg body water with positive relief,
deliberately small relief coefficients .1 (test configuration, not new
physiology) to retain urgency. Source stocks initially 16/40 kg; then
15.875/39.5 expected. Both own-capacity adapters must return zero, subsequent
same-position valid-sequence requests must reject without mass, energy,
revision or sequence change. Then actual stepWorld R must classify both
urgent needs blocked and not select them. This is a prospective positive
control, not yet a passing result. Distinguish from actual scarcity.

Second test uses authoritative stepWorld opt-in R (the existing approved
searchRecovery configuration, not M/L/L72) on seeds 31415 separated and
8080 reversed to 1000 ticks and 73 distant-both to 600, each with capacity
32 versus 128. Range2, 60 sec ticks, actual food 16 kg/water40 kg,
digestive1 kg/body2 kg. Scenario positions from initial individual and
existing distant builder, never passed as policy input. Six matched
workloads, no tuning, checkpoint 200/600/1000 as applicable. Memory
capacity is a scenario parameter, not new retention policy; changes
retention behavior and trajectory together, not a causal isolation of
eviction. Test-only observer retains exact individual source-sighting sets,
pre-action own capacity/global full-dose availability, actual local
observation/memory snapshot, independent BFS on known terrain, actual
base arbitration and receipts. No privileged inputs to controller.
Exclusive urgent categories first capacity, then scarcity, rest, current
visible reachable/disconnected, remembered absent, stale reachable/
disconnected, missing after prior sight, never seen. "Evicted-after-sight"
means no current sight and no retained record but actual prior sight;
retained-to-missing transitions separately recorded (may include immediate
eviction, not inferred deliberate forgetting). Requestable-not-selected
and graph-reachable-but-base-nonrequestable are separate nonexclusive
diagnostics, not causal proof. Observer uses source ID only for tracking
the single test source, never feeds coordinates to policy. First/last
sight, sight reacquisition, first/last positive receipts, longest gap,
condition, cargo, delivery, source stocks and actual mass/energy measured.
Expected conservation and deterministic 40-tick replay check; no
full snapshot restoration claim. Report actual final results when logs
exist, preserve adverse cases and no inferred improvement from coverage.

## Next decision gates

Inspect actual new job logs, aggregate each of six workloads and
capacity fixture; distinguish absence, eviction, known-graph connectivity,
arbitration and true physical scarcity or own capacity. Add independent
QA control for actual stale/evicted/reacquired transitions if not positive
in natural trajectories; no claim from classification alone. Then propose
a narrowly bounded retained-resource route reacquisition mechanism only
after mechanism-specific evidence. Compare unchanged R and matched
memory-policy variants across preregistered fresh seed/layout controls,
not tuned against old 8080/73. Preserve individual knowledge, current
observation override, authoritative executors, exact physical and
deterministic invariants. No new survival policy in this PR. Coordinate
with Biology and World Systems separately for actual turnover, provisioning
and eventual digestive processing. Do not attribute missing metabolism
to navigation or invent relief. QA must independently verify positive
capacity and actual repeated acquisition. No merge or default activation.


## Sprint 014 finalisation — actual completed CI

Exact tested head 76bae90a730bf7fe8c39a5291c106baff89f9794, [PR CI 47972598131](https://github.com/botsie02-lgtm/gaia/actions/runs/47972598131), job 147162129858: 719/719, zero failures/skips/cancellations; both diagnostic syntax gates, standalone TypeScript and production build passed. Actual logs contain 16 checkpoint rows, six terminal digests and one positive capacity record. Main now 73b3aca006c590f2da9afc598be0afe2d7ff6c12 (merged #90, CI 47979471880, job 147184973615, 717/717). Main advancement is only ARCHITECTURE, ROADMAP and the permanent ICCC document, no overlap with this branch. New documentation head requires its own CI. No change to test code in finalisation.

### Full actual checkpoint reconstruction

All rows use 14 individuals and cumulative metrics. Pairs F/W. Positive means actual receipt with strictly positive relief, not necessarily unique individuals. Never/seen-no-positive based on actual firstSight; repeat means >1 positive receipt of that kind. Both/repeat-both requires both kinds. No zero-condition individuals at any checkpoint. No repeated both at any checkpoint. All 16 rows passed exact per-material balance and original energy bound; largest observed absolute sensible-energy reconstruction residual 5.960464477539062e-7 J. No evidence of sustainable metabolism; no turnover/solvent in these six runs.

| Seed | Tick | Mem | Positive F/W | Once F/W | Repeat F/W | Never sight F/W | Seen no relief F/W | Both/repeat both | Mean/min condition |
|---|---|---|---|---|---|---|---|---|---|
| 73 | 200 | 32 | 0/0 | 0/0 | 0/0 | 14/14 | 0/0 | 0/0 | 0.823125/0.823125 |
| 73 | 200 | 128 | 2/2 | 2/2 | 0/0 | 12/12 | 0/0 | 2/0 | 0.842872/0.823125 |
| 73 | 600 | 32 | 4/4 | 4/4 | 0/0 | 10/10 | 0/0 | 4/0 | 0.506268/0.463125 |
| 73 | 600 | 128 | 2/2 | 2/2 | 0/0 | 12/12 | 0/0 | 2/0 | 0.525372/0.463125 |
| 8080 | 200 | 32 | 1/10 | 1/10 | 0/0 | 13/4 | 0/0 | 1/0 | 0.905220/0.823125 |
| 8080 | 200 | 128 | 1/11 | 1/11 | 0/0 | 13/3 | 0/0 | 1/0 | 0.905970/0.823125 |
| 8080 | 600 | 32 | 1/15 | 1/13 | 0/1 | 11/0 | 2/0 | 1/0 | 0.772070/0.569525 |
| 8080 | 600 | 128 | 4/18 | 4/10 | 0/4 | 10/0 | 0/0 | 4/0 | 0.787882/0.583525 |
| 8080 | 1000 | 32 | 4/23 | 4/5 | 0/9 | 8/0 | 2/0 | 4/0 | 0.553534/0.406640 |
| 8080 | 1000 | 128 | 7/24 | 7/5 | 0/9 | 6/0 | 1/0 | 7/0 | 0.597090/0.408743 |
| 31415 | 200 | 32 | 0/2 | 0/2 | 0/0 | 2/12 | 12/0 | 0/0 | 0.838825/0.823125 |
| 31415 | 200 | 128 | 0/2 | 0/2 | 0/0 | 4/12 | 10/0 | 0/0 | 0.838825/0.823125 |
| 31415 | 600 | 32 | 0/3 | 0/3 | 0/0 | 0/11 | 14/0 | 0/0 | 0.520098/0.463125 |
| 31415 | 600 | 128 | 2/2 | 2/2 | 0/0 | 1/11 | 11/1 | 1/0 | 0.514619/0.463125 |
| 31415 | 1000 | 32 | 2/7 | 2/7 | 0/0 | 0/2 | 12/5 | 2/0 | 0.198006/0.081112 |
| 31415 | 1000 | 128 | 5/4 | 5/4 | 0/0 | 0/8 | 9/2 | 2/0 | 0.182086/0.080988 |

| Seed | Tick | Mem | Stock kg F/W | Relief F/W | Mean max gap F/W | Worst gap F/W | Reacquired sight F/W | Retained-to-missing F/W | Full cargo ticks | Delivered |
|---|---|---|---|---|---|---|---|---|---|---|
| 73 | 200 | 32 | 16/40 | 0.000000/0.000000 | 200.0/200.0 | 200/200 | 0/0 | 0/0 | 0 | 0 |
| 73 | 200 | 128 | 15.75/39 | 1.600000/1.600000 | 193.1/193.3 | 200/200 | 0/0 | 2/2 | 294 | 0 |
| 73 | 600 | 32 | 15.5/38 | 3.200000/3.200000 | 552.3/552.0 | 600/600 | 0/0 | 0/0 | 314 | 46 |
| 73 | 600 | 128 | 15.75/39 | 1.600000/1.600000 | 593.1/593.3 | 600/600 | 0/0 | 2/2 | 1094 | 0 |
| 8080 | 200 | 32 | 15.875/35 | 0.800000/8.000000 | 196.7/186.0 | 200/200 | 0/12 | 0/0 | 80 | 15 |
| 8080 | 200 | 128 | 15.875/34.5 | 0.800000/8.800000 | 196.7/181.4 | 200/200 | 0/2 | 1/12 | 141 | 0 |
| 8080 | 600 | 32 | 15.875/32.5 | 0.800000/12.000000 | 596.7/503.1 | 600/599 | 0/34 | 0/0 | 419 | 30 |
| 8080 | 600 | 128 | 15.5/31 | 3.200000/14.233333 | 568.2/497.4 | 600/599 | 0/19 | 4/27 | 541 | 0 |
| 8080 | 1000 | 32 | 15.5/28.5 | 3.200000/18.400000 | 948.5/729.6 | 1000/997 | 0/53 | 0/0 | 857 | 42 |
| 8080 | 1000 | 128 | 15.125/28 | 5.600000/18.698667 | 862.1/711.1 | 1000/998 | 0/50 | 7/36 | 1520 | 28 |
| 31415 | 200 | 32 | 16/39 | 0.000000/1.600000 | 200.0/193.7 | 200/200 | 2/0 | 0/0 | 0 | 0 |
| 31415 | 200 | 128 | 16/39 | 0.000000/1.600000 | 200.0/193.7 | 200/200 | 1/0 | 11/2 | 0 | 0 |
| 31415 | 600 | 32 | 16/38.5 | 0.000000/2.400000 | 600.0/578.8 | 600/600 | 18/0 | 0/0 | 0 | 0 |
| 31415 | 600 | 128 | 15.75/39 | 1.600000/1.600000 | 575.1/593.7 | 600/600 | 19/0 | 22/2 | 0 | 0 |
| 31415 | 1000 | 32 | 15.75/36.5 | 1.600000/5.600000 | 990.4/904.5 | 1000/1000 | 40/0 | 0/0 | 0 | 0 |
| 31415 | 1000 | 128 | 15.375/38 | 4.000000/3.200000 | 901.4/953.4 | 1000/1000 | 36/0 | 34/6 | 0 | 0 |

### Independent urgent classification

Urgency here is base weighted motivational urgency >=.55, NOT raw physiological need. Counts are cumulative exclusive first-match categories with capacity/scarcity/rest precedence. All rows have zero capacity, scarce and absent-marker urgent intervals, and zero graph-reachable/base-nonrequestable counters. Missing-after-sight is observer classification, not proof of intentional forgetting. Not-selected is a nonexclusive requestable base opportunity without selection; doesn't imply a missed direct consumption, policy defect or causal effect. Graph connectivity is known terrain only, never global reachability. Actual reacquired sight is not arrival or consumption.

| Seed | Tick | Mem | Urgent F/W | Rest F/W | Visible reach F/W | Visible disconnected F/W | Stale reach F/W | Stale disconnected F/W | Missing after sight F/W | Never seen F/W | Requestable not selected F/W |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 73 | 200 | 32 | 2800/2800 | 336/336 | 0/0 | 0/0 | 0/0 | 0/0 | 0/0 | 2464/2464 | 0/0 |
| 73 | 200 | 128 | 2496/2494 | 288/288 | 8/6 | 0/0 | 0/0 | 0/0 | 0/0 | 2200/2200 | 6/0 |
| 73 | 600 | 32 | 7736/7732 | 948/948 | 16/12 | 0/0 | 0/0 | 0/0 | 0/0 | 6772/6772 | 12/0 |
| 73 | 600 | 128 | 7296/7588 | 862/886 | 8/6 | 0/0 | 0/0 | 0/0 | 0/270 | 6426/6426 | 6/0 |
| 8080 | 200 | 32 | 2646/1195 | 315/145 | 3/26 | 0/0 | 0/0 | 0/0 | 0/0 | 2328/1024 | 0/0 |
| 8080 | 200 | 128 | 2646/1181 | 315/133 | 3/29 | 0/0 | 0/0 | 0/0 | 0/0 | 2328/1019 | 0/0 |
| 8080 | 600 | 32 | 7846/2853 | 925/317 | 5/46 | 0/0 | 3/2 | 4/1115 | 0/0 | 6909/1373 | 5/7 |
| 8080 | 600 | 128 | 7450/2631 | 903/269 | 12/47 | 0/0 | 0/0 | 0/0 | 0/1064 | 6535/1251 | 0/0 |
| 8080 | 1000 | 32 | 12374/5920 | 1164/495 | 14/73 | 0/0 | 8/7 | 763/3972 | 0/0 | 10425/1373 | 10/15 |
| 8080 | 1000 | 128 | 10905/5421 | 1092/444 | 22/66 | 0/0 | 46/40 | 1/0 | 299/3620 | 9445/1251 | 41/33 |
| 31415 | 200 | 32 | 2800/2488 | 339/291 | 40/6 | 0/0 | 47/0 | 1446/0 | 0/0 | 928/2191 | 87/0 |
| 31415 | 200 | 128 | 2800/2488 | 339/291 | 29/6 | 0/0 | 257/0 | 7/0 | 1089/0 | 1079/2191 | 274/0 |
| 31415 | 600 | 32 | 8400/7380 | 1015/871 | 92/9 | 0/0 | 102/0 | 6078/284 | 0/0 | 1113/6216 | 194/0 |
| 31415 | 600 | 128 | 8054/7588 | 990/894 | 71/7 | 0/0 | 529/0 | 12/0 | 4619/276 | 1833/6411 | 554/0 |
| 31415 | 1000 | 32 | 13868/11929 | 1341/1161 | 153/21 | 0/5 | 153/0 | 11108/2205 | 0/0 | 1113/8537 | 300/0 |
| 31415 | 1000 | 128 | 12259/12625 | 1272/1253 | 105/12 | 0/2 | 779/0 | 17/84 | 8247/1242 | 1839/10032 | 805/0 |

| Seed | Mem | Ticks | Exact digest |
|---|---|---|---|
| 31415 | 32 | 1000 | a8005eaa713162c0850302480ccf97291d0b222802372b3c9795128f6224795d |
| 31415 | 128 | 1000 | 349c60b2f6e05d9bbe5e4672a25c69a0dc7fc0faaba5499d96222788b95fa75b |
| 8080 | 32 | 1000 | 21175a2f6064348090ab67e37d24910d566ca3be24caf5097150773a78c68e56 |
| 8080 | 128 | 1000 | 3a6486873951eb856bfd61bb2fcb6618a6b79e1a741de06bf9432ce32ccc6d92 |
| 73 | 32 | 600 | 2695e1b29cf8ada0e8c1305c81b7ffb41aa982cad802ff60d8e081ce7425335c |
| 73 | 128 | 600 | d0f381ddbbf3ba058bd76ea21a197d99389aee172223d2bfe4bc8d2cc8405872 |

### Critical design confound — actual source inspection

At current main, world.ts selects AgentMemory navigation retention for
nonlegacy agents at capacity <= NAVIGATION_MEMORY_MAX_CAPACITY; memory/index.ts
defines that constant as 64. Navigation retention at range2/cap32 has
searchEnabled (capacity>=16, range1–2), reserves one positive nonabsent
water-source and food-source record in ordinary capacity, hub/origin,
some corridor and recent/near terrain, and regional search pressure.
Cap128 instead uses recency retention, without these reserved slots and
navigation pressure metadata. Thus the 32 vs 128 arms are compound
configuration comparisons (capacity AND retention algorithm, plus
trajectory differences), not an isolated memory-size intervention.
No conclusion that larger memory itself increases eviction or improves
navigation. Future experiments must hold retention mode and other
navigation semantics fixed, or explicitly factor capacity x retention
in an isolated controller. No new live World option authorized here.

### Interpretation of all six terminal workloads

- 31415 separated, 1000 ticks: cap32 vs128 both 2/2, repeat both 0/0,
  food positive receipts 2/5, water 7/4, mean condition .198006/.182086,
  minimum .081112/.080988; cargo/delivery zero both. Cap32 all 14 saw
  food, 12 saw but never had positive food relief; 40 food sight
  reacquisitions yet only two positive food receipts. Food stale-
  disconnected urgent ticks 11108 (cap128 17), cap128 missing-after-
  sight 8247 (cap32 0); food requestable-not-selected 300/805.
  128 improves food mean longest gap 990->901 ticks (rounded), worsens
  water 905->953 and water never-sight 2->8. Worst gap remains 1000
  both needs, both arms. Retention alone is insufficient to restore
  local path, prioritization or receipt.
- 8080 reversed, 1000: cap32 vs128 both 4/7, food positive 4/7,
  water 23/24, repeated water individuals 9/9; no repeated food or
  repeated both. Mean .553534/.597090, min .406640/.408743,
  mean food maximum gap 949->862, water 730->711; worst water gap
  997->998, food 1000 both. Full cargo ticks 857->1520 and delivered
  42->28. At cap32 water stale-disconnected 3972, cap128 water missing-
  after-sight 3620. Water sight reacquisition 53/50, not equivalent to
  repeated positive relief. Food never-sight 8/6. Better combined
  first intake does not establish reliable long-duration survival.
- 73 distant both, 600: cap128 discovers both earlier (two at 200
  vs zero) but at 600 both 4/2; neither repeats. Average condition
  .506268/.525372 despite worse consumption and mean maximum gaps
  552->593 for both needs; timing and distribution of relief matter.
  Minimum .463125 both, worst gap 600 both, full cargo 314->1094,
  deliveries 46->0. Never-sight 10/12 each resource. This remains
  predominantly first-discovery failure, not a retention-only problem.
- Across six terminal runs no repeated both, zero urgent capacity or
  scarcity classifications, stocks at least 15.125kg food and 28kg
  water (all checkpoint minima). Positive food/water receipts are
  10/34 at cap32 and 14/30 at cap128 across three independent horizons;
  both totals 10/11, repeated both zero. Do not average away the
  seed-specific declines or treat same-world agents as independent.
  Aggregate condition is not a mortality measure. None proves a
  general memory or exploration budget improvement.

### Independently exercised capacity — actual results, not expectation

Actual GAIA_REACQUISITION_CAPACITY: {"agent":136,"foodKg":15.875,"waterKg":39.5,"foodHeld":0.125,"waterHeld":0.5,"feedSequence":2,"drinkSequence":2,"rejections":["feed-rejected","drink-rejected"],"selected":"explore","foodUrgency":0.703125,"waterUrgency":0.8099999999999998}.
The test committed real positive .125kg food and .5kg water doses into
full own compartments while actual sources retained 15.875kg and
39.5kg. Valid next sequence 2 requests rejected, unchanged revision,
sequences and mass/energy (asserted). Next authoritative R selected
explore; both high weighted urgency (.703125 food/.81 water) evaluations
blocked. This proves capacity blocking independent of source exhaustion
in this fixture, not that capacity caused the six matrix failures.

Independent QA #98 at 7827617dd49558a70d60c0af99bd5580c6ccc8f1,
actual PR CI 47973296529 job 147164458680, 726/726, separately verified
GAIA_QA_S014_ACTUAL_CAPACITY: source shortage ("Insufficient liquid
water"), body cap ("Insufficient body reservoir capacity"), aggregate-only
cap at 125000000000 ng ("Insufficient total retained water capacity"),
food cap ("Insufficient digestive reservoir capacity"); actual authorized
turnover positive control body 125g before ->375g after 250g drink,
digestive solvent 125g, waste 250g, crystal 125g->250g after 125g feed.
QA confirms isolated own-capacity vs stock and real recovered headroom.
This is existing World authority, not autonomous ICCC, dissolution,
digestion or indefinite repeated acquisition. No use of direct-action
fixture as autonomous policy result.

### Final recommendation — persistent reacquisition, not larger budgets

Propose next isolated Intelligence experiment on separate survival branch,
only after Architecture approval, with no ICCC dependency:
1. Reproduce unchanged R exact rows, explicit retention-mode/capacity
   factorial at same range and otherwise matched semantics; hold one
   factor fixed, no silent live World policy edit. New test-only
   scenario controls are needed to compare same capacity/retention.
2. Distinguish first sight -> retained positive source evidence -> locally
   requestable route -> selected approach -> actual endpoint -> arrival ->
   valid receipt -> positive relief -> later reacquisition. Add chronological
   per-source episode observer, actual commitment interruption/resume,
   current local topology and capacity/stock at planning AND execution;
   independently validate current observation precedence, stale vs absent
   vs evicted, no hidden resource location. Existing aggregate counts
   cannot reconstruct exact temporal causal sequence.
3. Prototype a bounded, own-evidence source-revisit commitment and local
   corridor repair in isolation: use retained positive sighting or its
   actual last checked tile only; reserve within existing memory budget
   rather than a duplicate global map. If disconnected, seek a locally
   reachable boundary justified by known topology, with finite attempts,
   verified route progress, and interruption for protected needs/rest/
   delivery. Recheck location, not assume stock; absent marker prevents
   blind consumption and evicted unknown means no target until reacquired.
   No forced movement or bypass of source exclusions, capacity, arbitration,
   actual executor, biology or memory. Never repeatedly chase a stale
   unrequestable target without actual progress. Not an approved algorithm.
4. Explicitly test warm, disconnected, evicted, occluded/absent, contested
   and capacity-reopened positive controls; pair near/separated/reversed/
   distant and both resource orders, 200/600/1000 plus longer approved
   horizons, fresh independently reserved seeds. Include existing R and
   historical M/L/L72 as separate regression controls only. Prioritize
   repeated-both individuals, worst individual positive-relief gaps,
   condition, failed/abandoned approaches, stock/capacity and delivery;
   no favorable-only reporting, no default activation.
5. Separate no-turnover matched matrix from actual authorized turnover/
   provisioning parity, using QA physical receipt and balance reconstruction;
   do not claim food saturation relieved by unsupported digestion. Long-
   duration tests must distinguish inability to acquire food/water from
   real finite retention/physiological limitations. No invented energy.

Disposition: accept diagnostic evidence, not policy adoption. Actual
survival failures remain unresolved. Main and specialist exact-head CI
recheck required; no merge by Intelligence.
