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

## New observer-only investigation (code committed; results pending actual CI)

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
