# Mixed-needs recovery — Sprint 010

Independent opt-in candidate in src/sim/agents/motivations/mixed-needs-recovery.ts.
Main bab2e303eed7e03936e026af4a29a9b3d35d3572, PRs #50–54 merged,
[combined CI 46786546851](https://github.com/botsie02-lgtm/gaia/actions/runs/46786546851)
525/525 tests, zero failures/skips/cancellations, TypeScript and build passed.
The combined main logs ran existing full World O/D/AD/R water and mixed
comparisons before any candidate changes. O ordinary, D discovery-only,
AD previous adaptive plus discovery, R geographic search recovery, M new
independent mixed-needs candidate. Seed42, 200 ticks, 14 agents, 60 seconds,
range2/memory32, food 8kg/.125kg dose/.5kg capacity/6.4 relief per kg,
water 20kg/.5kg dose/1kg capacity/1.6 relief per kg. No turnover or thermal.
Food-only initial hunger .95/thirst0, mixed .95/.95. Separated food (24,18),
water original distant benchmark builder. All positions are test setup only.

| Full World | Feeders O/D/AD/R | Drinkers O/D/AD/R | Delivered O/D/AD/R | Mean condition O/D/AD/R |
|---|---|---|---|---|
| food-only |14/14/14/14|0/0/0/0|163/164/164/164|.999313/.999606/.999606/.999606|
| co-located |14/14/14/14|14/14/14/14|172/165/165/165|.996650/.998013/.998013/.998013|
| separated |0/2/14/1|0/2/0/2|0/9/95/0|.823125/.839439/.850125/.838968|

Separated R selected 1982 water and 238 food successful unknown-search
moves, compared with D 2196/208 and AD 1127/0. R 238 blocked-search
agent-ticks, AD 1315. R 1734 observed union tiles, AD 793. R had no
harvest or delivery, AD delivered95 with 1587 cumulative full-cargo ticks.
These are not proof of optimality or of food/water-directed discovery.
Additional test-only observer records missed urgent known resource
opportunities, both-unknown intervals, transitions between selected
biological goals (ignoring intervening ordinary goals), eligible urgent
intervals with no matching relief, actual source sightings/commits
and distinct both-consuming individuals.

## Mechanism

Both unknown food and water searches ask the same geographic discovery
planner to explore the same local known terrain. Changing the goal label
does not discover a different type of source. Do not maintain separate
fictional geographic maps or assign credit for a meal to thirst. Reuse
the existing recovery proposal, source-specific evidence and rejection
stamps, validated own capacity, mandatory rest, scores, survey horizon
48/stagnation8/pause6, and commitment rules. Candidate never passes a
modified physiological state or invented observations to any policy.

Only when both own feeding and drinking contracts are present, modify
eligible score for a known requestable resource whose raw urgency >=.55:
add .30 opportunity bonus and up to .16 neglect bonus. Neglect is the
count of eligible urgent intervals without confirmed relief, capped32;
bonus scales linearly by neglect/32. It freezes while blocked, resets when
raw urgency falls below threshold or actual matching relief is positive.
A positive feed resets food debt only, a positive drink water debt only.
Both known resources receive the same opportunity bonus, so urgency and
bounded neglect/commitment still compete. A known route on cooldown
(score null), rejected source, full reservoir or mandatory rest is never
made feasible by a bonus. A known route is still only an opportunity,
not assured need satisfaction. Unknown surveys receive neither bonus:
relabelling generic exploration is not new geographic progress. The
existing known target travel limits and source retry restrictions remain.

During an actual shared survey pause, if no known resource opportunity
exists and an urgent unknown search exists, release only the existing
ordinary collection candidate's cargo-defer restriction, and only when
its ordinary adaptive retry is not active. Use its base score minus the established bounded ordinary failure penalty;
real local
work/route evidence is still required. Rest and ordinary exploration
compete. No cargo deletion or fabricated delivery. This is a bounded
opportunity-cost adjustment; can increase cargo loading.

If actual feed/drink relief is positive and the other need was urgent
and unknown-search feasible at planning, preserve shared survey
attempt/stagnation/retry state rather than erasing the other need's
unresolved survey budget. Otherwise use established reset. Positive
consumption is not geographic evidence; zero-relief commits and rejected
consumption never reset it. Shared hard horizon prevents alternating
labels or meals from continuously avoiding survey pauses. Known-source
depletion/capacity/rejection use existing local evidence; neither
absence of sight nor exhaustion of a known source proves global absence.
Unavailable resources can be retried after bounded pauses, not guaranteed
to be abandoned forever. Single-resource/disabled-resource configurations
delegate the original recovery decision and state transition exactly;
additional diagnostic evidence does not affect their decisions.

The old recovery call is a pure proposal. Rescore its evaluations with
the candidate's explicit adjustments and original stable goal ordering,
commitment margin and horizon. If selection changes, rebuild the sole
pending request and commitment for the new action, retaining the original
typed feed/drink sequence and target. Only commit the selected survey
proposal; discard any unselected pure proposal. A switch between generic
search labels can reuse the same proposal; if moving from non-survey to
survey, plan once from the already ingested observation. Source stamps
for a newly selected remembered source follow the same bounded insertion
rule. No duplicate actual actions, perception ingestion or feedback.

## State and integration

```ts
createMixedRecoveryState(agentId, completedTick)
decideMixedRecovery(input, previous, observedDiscovery, motivationConfig,
  recoveryTuning, mixedTuning)
resolveMixedRecoveryFeedback(nextState, actualFeedback)
restoreMixedRecoveryState(snapshot)
```

One embedded SearchRecoveryState is the sole authoritative adaptive
commitment, water/food rejection evidence, shared geographic counters
and pending action. Two fixed ordered per-need records contain neglected
(0..32), cumulative survey attempts, successful known approach moves,
positive commits, zero commits and rejected (all saturate65535). Separate
approach counts represent actual resolved movement towards a locally
selected known route, not distance-to-source or relief. One pending pair
of flags tracks known approach and preservation of the other's survey.
No additional terrain map, unbounded histories, clock, RNG, shared
population knowledge or external dependency. Restore validates structure,
bounds and pending identity via existing recovery validator. State is
detached/frozen, one linear feedback chain; saved stale states are not
authentication against replay. Extra state O(1) per individual. No
separate runtime/heap profiling. Tuning explicit bounded utility bonuses
0..0.5 and boolean pauseWork/preserveOtherSurvey; persist same tuning
with snapshot. Values are heuristics, not physical laws.

World Systems integration must explicitly opt in, ingest observation,
memory and discovery exactly once per individual before all actions,
use only the returned decision and selected discovery state, execute
stable-ID actual authority requests, apply optional turnover then elapsed
biology once, then project actual endpoint for successful movement and
actual feed/drink target/sequence/relief from authoritative receipts.
Only one mixed feedback state transition, no separate old recovery
feedback. The old proposal is explanatory, not a second commitment.
Expose actual adjusted score, raw urgency, separate need debt, true
receipt counts and shared geographic evidence; retain fail-stop for
partial commits and do not replay them. No activation in World, no
changes to existing policy, memory, discovery, biology, inventory, QA
production or existing tests.

## Evaluation boundaries

Full World baseline uses actual stepWorld and existing options. Candidate
matrix compares matched partial controllers R/M, all pre-action plans
before real stable-order executeAgentAction and completeAgentTick;
no construction/hearth/thermal/turnover/maintenance or enhanced scheduler
integration. Actual per-material mass and sensible energy verified each
tick; independent feed/drink sequences checked after each action.
Observer-only exact tile sets, source sight, consumption chronology,
individual and population statistics are never candidate inputs.
Additional separated cases use each seed's initial agent tile and
unchanged distant builder; reversed cases swap food/water placement,
finite doses, unavailable configurations, nearby and long water-only
fixtures. Seed31415 is an additional held-out evaluation case, not a
blind test. Sensitivity changes only opportunity/neglect bonus, pause
work and relief reset behavior on seed42 separated. Do not select
parameters solely to maximize that row. No synthetic consumption or
relief; test-only controlled relocation in focused sequence fixtures
is not autonomous navigation. No digestion, replenishment, metabolism,
sustainable survival, death or full World restoration claim.

## Sprint 010 Architecture finalisation

Reviewed commit 47f9b4b369bc19b4286e603649c0def34fca1bed, [PR CI 46788543799](https://github.com/botsie02-lgtm/gaia/actions/runs/46788543799):
531/532, one focused fixture failure; all full World, paired-controller and
sensitivity rows emitted successfully. Main c47fde4d8d9d84dc278bfa372c80eb8e4d75b74c
includes #56, #58, #60, [main CI 46792808626](https://github.com/botsie02-lgtm/gaia/actions/runs/46792808626)
553/553, zero failures/skips/cancellations, TypeScript and production build.
Merged exact main tree plus three nonoverlapping specialist files in two-parent
commit 65b86b9679c3e2a6a22dd520e12d94021faeccd9.

The original water-approach fixture used initial thirst .70, which produces
raw urgency .49 (squared need, weight 1), below .55. Initial hunger .95
produces .722 (weight .8). After one 60-second survey interval thirst still
does not qualify for the known opportunity or neglect bonus. Known water
feasibility alone does not override the stronger food utility. This is a
legitimate arbitration outcome, not an unavailable route or receipt failure.
Commit b889a95 preserves the original input as a positive assertion of
continued food search, and introduces a separate initial thirst .75
fixture (urgency .5625) to demonstrate an actual selected known-water approach
followed by committed drinking. Both fixtures retain the original controlled
completed-boundary relocation, never counted as autonomous discovery.
They emit GAIA_MIXED_APPROACH with genuine visible sources, raw biology,
prior commitment, feasibility, base and adjusted scores, neglect counters,
selected goal and action; the corrected fixture checks actual approach
endpoint, independent sequences, .5kg transfer, positive relief, preserved
food debt and shared survey count, duplicate feedback and restoration.
No production candidate, benchmark scenario, or tuning parameter changed.

### Reviewed full World observer results

All rows below come from the reviewed workflow, not a claim of completed
final-head CI. Exact individual records are retained in the CI JSON.
R is full integrated existing recovery, not the new candidate.

| Scenario/mode | Feeders/drinkers/both | Food/water discoverers | Feeds/drinks | Hunger/thirst relief | Union sight | Full cargo ticks | Delivered | Rest mandatory/voluntary | Mean condition |
|---|---|---|---|---|---:|---:|---:|---|---:|
| food-only-O | 14/0/0 | 14/0 | 14/0 | 11.200000/0 | 583 | 678 | 163 | 336/0 | 0.999313 |
| food-only-D | 14/0/0 | 14/0 | 14/0 | 11.200000/0 | 538 | 727 | 164 | 336/0 | 0.999606 |
| food-only-AD | 14/0/0 | 14/0 | 14/0 | 11.200000/0 | 538 | 727 | 164 | 336/0 | 0.999606 |
| food-only-R | 14/0/0 | 14/0 | 14/0 | 11.200000/0 | 538 | 727 | 164 | 336/0 | 0.999606 |
| co-located-O | 14/14/14 | 14/14 | 14/20 | 11.200000/13.633333 | 578 | 801 | 172 | 336/0 | 0.996650 |
| co-located-D | 14/14/14 | 14/14 | 14/19 | 11.200000/13.254000 | 542 | 749 | 165 | 336/0 | 0.998013 |
| co-located-AD | 14/14/14 | 14/14 | 14/19 | 11.200000/13.254000 | 542 | 749 | 165 | 336/0 | 0.998013 |
| co-located-R | 14/14/14 | 14/14 | 14/19 | 11.200000/13.254000 | 542 | 749 | 165 | 336/0 | 0.998013 |
| separated-O | 0/0/0 | 13/0 | 0/0 | 0/0 | 1408 | 0 | 0 | 336/0 | 0.823125 |
| separated-D | 2/2/2 | 13/2 | 2/2 | 1.600000/1.600000 | 1702 | 18 | 9 | 336/0 | 0.839439 |
| separated-AD | 14/0/0 | 14/0 | 14/0 | 11.200000/0 | 793 | 1587 | 95 | 336/0 | 0.850125 |
| separated-R | 1/2/0 | 11/2 | 1/2 | 0.800000/1.600000 | 1734 | 0 | 0 | 336/0 | 0.838968 |

Separated full World root-cause observer:

| Policy | Missed urgent known food | Both unknown | Biological goal transitions | Food/water search | Blocked search |
|---|---:|---:|---:|---|---:|
| O | 122 | 2342 | 0 | 0/2464 | 0 |
| D | 63 | 2346 | 2 | 208/2196 | 0 |
| AD | 75 | 1900 | 32 | 0/1127 | 1315 |
| R | 54 | 2377 | 4 | 238/1982 | 238 |

### Reviewed matched partial-controller comparisons

18 paired scenarios, arrows R→M, same actual authority and physical
settings within each pair. Both means distinct individuals committing
both consumption kinds, not the minimum of population totals.

| Scenario (seed/ticks) | Feeders / drinkers / both | Feeds / drinks | Hunger / thirst relief | Food / water discoverers | Union sight |
|---|---|---|---|---|---|
| food-only (42/200) | 14→14 / 0→0 / 0→0 | 14→14 / 0→0 | 11.200000→11.200000 / 0→0 | 14→14 / 0→0 | 538→538 |
| co-located (42/200) | 14→14 / 14→14 / 14→14 | 14→14 / 19→19 | 11.200000→11.200000 / 13.254000→13.254000 | 14→14 / 14→14 | 542→542 |
| separated (42/200) | 1→13 / 2→2 / 0→2 | 1→13 / 2→4 | 0.800000→10.400000 / 1.600000→2.002667 | 11→13 / 2→2 | 1734→1732 |
| separated-7 (7/200) | 0→11 / 2→2 / 0→2 | 0→11 / 2→3 | 0→8.800000 / 1.600000→1.801333 | 12→11 / 2→2 | 1740→1752 |
| distant-both-7 (7/200) | 2→2 / 2→2 / 2→2 | 2→2 / 2→2 | 1.600000→1.600000 / 1.600000→1.600000 | 2→2 / 2→2 | 1712→1717 |
| separated-12345 (12345/200) | 0→10 / 2→2 / 0→2 | 0→10 / 2→4 | 0→8.000000 / 1.600000→2.002667 | 12→10 / 2→2 | 1727→1729 |
| separated-99 (99/200) | 0→9 / 2→2 / 0→2 | 0→9 / 2→3 | 0→7.200000 / 1.600000→1.801333 | 9→10 / 2→2 | 1699→1753 |
| reversed-99 (99/200) | 2→2 / 9→9 / 2→2 | 2→2 / 9→9 | 1.600000→1.600000 / 7.200000→7.200000 | 2→2 / 9→10 | 1722→1753 |
| separated-2026 (2026/200) | 0→7 / 2→2 / 0→2 | 0→7 / 2→3 | 0→5.600000 / 1.600000→1.801333 | 10→7 / 2→2 | 1644→1719 |
| separated-31415 (31415/200) | 0→10 / 2→1 / 0→1 | 0→10 / 2→2 | 0→8.000000 / 1.600000→1.001333 | 12→10 / 2→2 | 1694→1747 |
| reversed-31415 (31415/200) | 2→1 / 12→10 / 2→1 | 2→1 / 12→10 | 1.600000→0.800000 / 9.600000→8.000000 | 2→2 / 12→10 | 1730→1747 |
| finite (42/200) | 2→3 / 2→2 / 2→2 | 2→3 / 2→2 | 1.600000→2.400000 / 1.600000→1.600000 | 10→7 / 6→6 | 1750→1732 |
| unavailable-food (42/200) | 0→0 / 14→14 / 0→0 | 0→0 / 14→14 | 0→0 / 11.200000→11.200000 | 0→0 / 14→14 | 1697→1697 |
| unavailable-water (42/200) | 0→0 / 0→0 / 0→0 | 0→0 / 0→0 | 0→0 / 0→0 | 14→14 / 0→0 | 1736→1736 |
| unavailable-both (42/200) | 0→0 / 0→0 / 0→0 | 0→0 / 0→0 | 0→0 / 0→0 | 0→0 / 0→0 | 1731→1731 |
| seed7-finite-near (7/1000) | 0→0 / 14→14 / 0→0 | 0→0 / 14→14 | 0→0 / 5.753333→5.753333 | 0→0 / 14→14 | 1768→1768 |
| seed7-finite-distant (7/1000) | 0→0 / 9→9 / 0→0 | 0→0 / 9→9 | 0→0 / 7.200000→7.200000 | 0→0 / 9→9 | 1768→1768 |
| distant (12345/200) | 0→0 / 2→2 / 0→0 | 0→0 / 3→3 | 0→0 / 1.806667→1.806667 | 0→0 / 2→2 | 1723→1723 |

| Scenario | Food/water search moves | Missed known food/water | Blocked search | Full cargo ticks/max run | Delivered | Mandatory/voluntary rest | Mean condition | Zero-condition agents |
|---|---|---|---|---|---|---|---|---|
| food-only | 10→10 / 0→0 | 0→0 / 0→0 | 0→0 | 727→727 / 32→32 | 164→164 | 336→336 / 0→0 | 0.999606→0.999606 | 0→0 |
| co-located | 0→0 / 10→10 | 0→0 / 0→0 | 0→0 | 749→749 / 32→32 | 165→165 | 336→336 / 0→0 | 0.998013→0.998013 | 0→0 |
| separated | 238→0 / 1982→1955 | 54→0 / 0→0 | 238→216 | 0→1372 / 0→148 | 0→23 | 336→336 / 0→0 | 0.838968→0.870088 | 0→0 |
| separated-7 | 241→0 / 1974→2057 | 94→0 / 0→0 | 239→225 | 0→1732 / 0→150 | 0→13 | 340→338 / 0→0 | 0.838925→0.854664 | 0→0 |
| distant-both-7 | 0→0 / 1974→1974 | 0→0 / 0→0 | 215→215 | 163→1672 / 52→150 | 25→27 | 339→339 / 0→0 | 0.843378→0.843378 | 0→0 |
| separated-12345 | 246→0 / 1977→2059 | 86→0 / 0→0 | 234→228 | 0→1596 / 0→149 | 0→12 | 337→336 / 0→0 | 0.838825→0.854607 | 0→0 |
| separated-99 | 242→0 / 1975→2057 | 91→0 / 0→0 | 240→228 | 0→1618 / 0→148 | 0→15 | 337→337 / 0→0 | 0.838925→0.853278 | 0→0 |
| reversed-99 | 1087→1073 / 973→984 | 0→0 / 0→0 | 218→228 | 121→1618 / 57→148 | 15→15 | 337→337 / 0→0 | 0.903455→0.902077 | 0→0 |
| separated-2026 | 240→0 / 1978→2064 | 118→0 / 0→0 | 240→228 | 0→1669 / 0→150 | 0→17 | 336→336 / 0→0 | 0.838825→0.851107 | 0→0 |
| separated-31415 | 240→0 / 1976→2070 | 87→0 / 0→0 | 239→233 | 0→1649 / 0→149 | 0→16 | 339→338 / 0→0 | 0.838825→0.852421 | 0→0 |
| reversed-31415 | 1223→1100 / 838→970 | 0→0 / 0→0 | 209→233 | 65→1649 / 38→149 | 16→16 | 338→338 / 0→0 | 0.911428→0.901970 | 0→0 |
| finite | 0→0 / 1888→1883 | 112→0 / 0→0 | 216→216 | 103→1514 / 15→148 | 39→46 | 336→336 / 0→0 | 0.848314→0.851058 | 0→0 |
| unavailable-food | 2165→2165 / 10→10 | 0→0 / 0→0 | 252→252 | 0→0 / 0→0 | 0→0 | 336→336 / 0→0 | 0.959826→0.959826 | 0→0 |
| unavailable-water | 0→0 / 2212→2212 | 150→150 / 0→0 | 252→252 | 0→0 / 0→0 | 0→0 | 336→336 / 0→0 | 0.823125→0.823125 | 0→0 |
| unavailable-both | 0→0 / 2212→2212 | 0→0 / 0→0 | 252→252 | 0→0 / 0→0 | 0→0 | 336→336 / 0→0 | 0.823125→0.823125 | 0→0 |
| seed7-finite-near | 0→0 / 10020→10020 | 0→0 / 0→0 | 1185→1185 | 3575→3575 / 877→877 | 117→117 | 761→761 / 1681→1681 | 0→0 | 14→14 |
| seed7-finite-distant | 471→471 / 10070→10070 | 0→0 / 0→0 | 1246→1246 | 3833→3833 / 874→874 | 93→93 | 689→689 / 1695→1695 | 0→0 | 14→14 |
| distant | 12→12 / 2231→2231 | 0→0 / 0→0 | 218→218 | 185→185 / 108→108 | 7→7 | 137→137 / 292→292 | 0.332166→0.332166 | 0→0 |

### Sensitivity (seed42 separated, matched controller)

| Variant | Feeders/drinkers/both | Feeds/drinks | Hunger/thirst relief | Union | Full cargo | Delivered | Blocked search | Mean condition |
|---|---|---|---|---:|---:|---:|---:|---:|
| default | 13/2/2 | 13/4 | 10.400000/2.002667 | 1732 | 1372 | 23 | 216 | 0.870088 |
| no-opportunity | 4/2/0 | 4/2 | 3.200000/1.600000 | 1692 | 1603 | 0 | 252 | 0.844068 |
| no-neglect | 13/2/2 | 13/4 | 10.400000/2.002667 | 1732 | 1372 | 23 | 216 | 0.870088 |
| no-pause-work | 11/2/2 | 11/4 | 8.800000/2.002667 | 1753 | 156 | 21 | 216 | 0.867174 |
| reset-on-either | 13/2/2 | 13/4 | 10.400000/2.002667 | 1725 | 1412 | 20 | 195 | 0.870088 |
| lower-bonus | 13/2/2 | 13/4 | 10.400000/2.002667 | 1740 | 1232 | 23 | 216 | 0.868813 |
| higher-bonus | 13/2/2 | 13/4 | 10.400000/2.002667 | 1732 | 1372 | 23 | 216 | 0.870088 |

Opportunity bonus is the principal measured improvement (without it
4 feeders, 2 drinkers, zero both; default 13/2/2). No-neglect variant
matches default aggregate outcomes in seed42: independent neglect evidence
is verified by focused fixtures, but incremental population benefit is
not demonstrated here. Pause work increases deliveries from21 to23 and
feeders11 to13 but increases cumulative cargo saturation156→1372.
Preserving other survey episode changes delivery/blocked search but does
not change seed42 feeder/drinker/both counts. Lower bonus misses five
known food opportunities, higher bonus matches default aggregate values.
Do not infer universal optimality from this single-seed sensitivity.

Adverse cases: separated-31415 feeders0→10, drinkers2→1, both0→1,
water relief1.6→1.001333; mean condition improves but water reliability
regresses. Reversed-31415 feeders2→1, drinkers12→10, both2→1,
mean condition .911428→.901970, cumulative full cargo65→1649.
Reversed-99 retains2/9/2 but mean condition falls .903455→.902077
and full cargo121→1618. Distant-both-7 unchanged2/2/2 despite
full cargo163→1672. The work release and interruptions impose costs;
not a universal improvement or recommendation to enable by default.
Unavailable-water (disabled drinking contract) still has zero feeders
despite visible food: single-resource delegation intentionally retains
this preexisting pathology rather than redesigning disabled-resource
semantics. Unavailable-food/both likewise unchanged. Those fixtures
are disabled authority cases, not evidence of global absence in a
registered but empty resource landscape. Finite exhaustion uses actual
finite doses; candidate3 feeders/2 drinkers/2 both. Water-only seed7
near14 and distant9 drinkers, seed12345 distant2; all non-digest
measurement fields identical in single-resource pairs. Long seed7
still all14 zero condition. No sustainable survival claim.

No new candidate code is required for the finalisation fixture correction.
The comparison matrix and parameter sensitivity remain unchanged.
