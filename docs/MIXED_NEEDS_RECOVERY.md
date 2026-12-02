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
its ordinary adaptive retry is not active. Use its base score (does not
restore a penalty for a partial ordinary failure streak); real local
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
