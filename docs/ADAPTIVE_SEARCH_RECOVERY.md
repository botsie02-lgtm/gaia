# Adaptive survey recovery — Sprint 007

Independent opt-in policy in src/sim/agents/motivations/search-recovery.ts.
Neither the ordinary nor the Sprint 004 adaptive policy is edited; discovery,
World, memory, biology, inventory and QA production modules are unchanged.
This is goal arbitration, not learned general intelligence, geographic
completeness or a new consumption authority.

## Baseline before implementation

Main 5f807de932d07d5363b622b2d179009a7ee6da0e, PRs #36–39 merged,
[CI 46564537837](https://github.com/botsie02-lgtm/gaia/actions/runs/46564537837)
375 tests and production build passed. Independent observer-only commit
5f51fbc [CI 46565055027](https://github.com/botsie02-lgtm/gaia/actions/runs/46565055027)
376 tests passed; six full World runs with seed 7, 1000 ticks, 14 individuals,
physical resources, 300 modeled seconds/tick, range 2/memory 32, event
capacity 256, thermal/turnover disabled. 7 kg, dose .5, capacity 1,
1.6 relief/kg, default initial physiology. Source placements are the
unchanged benchmark builders; they are never policy inputs.

O original, D discovery only, AD adaptive plus discovery.

| Scenario/mode | Drinkers/commits | Relief | First drink | Union/individual coverage | Full cargo ticks/max | Delivered | Voluntary/mandatory rest | Blocked search |
|---|---:|---:|---:|---|---|---:|---|---:|
| Near O |14/14|5.893333|54|1615/14520|3103/876|120|561/1848|0|
| Near D |14/14|5.893333|54|1767/20663|3103/876|120|562/1848|0|
| Near AD |14/14|5.753333|54|1455/9961|10529/802|208|5033/0|6771|
| Distant O |1/1|.8|295|1725/14662|1234/928|88|283/1987|0|
| Distant D |8/8|6.4|129|1768/21187|3707/928|88|507/1824|0|
| Distant AD |0/0|0|—|1489/10523|11225/740|187|5026/0|7247|

All 14 finish at zero condition in every row. All specified distant
measurements reproduce exactly. Distant AD 4698 blocked ticks rest,
1854 selected work, 695 ordinary exploration; 2222 new tile instances
during blocked ticks (observer count of first individual sightings).
Search-only moves D 10659 (2472 revisits, 4858 no-new-sight), AD 5375
(2122 revisits, 3343 no-new-sight); includes food and water. All-move
revisits D 2693/11520 vs AD 3941/8677. Persistence selections D 510,
AD 2531. These are activity and geographic correlations, not a unique
causal explanation. Existing search budget eight / cooldown twelve
counts successful unknown moves as no-relief attempts irrespective of
survey novelty. Rest and new collection can displace survey continuation;
full cargo changes the ordinary navigator's choices but is unrelated to
biological need satisfaction. No cargo removal or resource location is
inferred from these observations.

## Candidate mechanics

Use the existing adaptive engine for base evaluation, identity and input
validation, source-specific rejection restrictions (six ticks unless
genuine changed observation/capacity), stale/absent/exhausted evidence,
own drinking capacity, direct known water and ordinary goal feasibility.
Keep all raw urgency unchanged. Existing adaptive feedback and source
stamps are reused; its nested historical shared-search counters are not
the candidate's governing generic survey budget. No source stamps
authorize navigation. The candidate replaces only generic search arbitration
and eligible ordinary cargo adjustments, not the discovery planner.

For the immediately preceding resolved successful survey, compare the
genuine next pre-action discovery observation with the selected proposal's
coverage sum and target/best distance. Require the actual endpoint to match
the observation. Increased approximate coverage is novel sight evidence
(not exact distinct-tile count); a decrease in best distance to the same
retained waypoint is useful approach evidence (not novel sight). A replaced
waypoint alone gives no progress credit. A successful move with neither is
a no-progress attempt; rejected survey requests also consume the budget.
Forced rest is not a failed survey. Credit reduces the stagnation streak,
not the cumulative survey attempt count, and never reduces biological need.
New sightings from unrelated work/rest are retained in discovery state but
do not retroactively credit a survey. Bloom-filter false positives can
undercount geographic novelty. The observer's exact sets are test-only.

Default tuning: at most 48 survey attempts, or eight consecutive attempts
without observed progress, then pause for six logical ticks (eligible at
retryAt). Shared between unknown food and water; a renamed search does not
bypass the pause. The hard attempt cap applies even when all moves yield
novel sight. On expiry reset both counters. Direct confirmed drinking with
positive relief clears the survey episode; known opportunities and mandatory
rest use existing adaptive constraints. While eligible, unknown search
score = base urgency-minus-cost-minus-uncertainty score minus min(.24,
.03*stagnantMoves). Use existing deterministic stable order and bounded
switch margin/commitment. No longer-term commitment to a resource or route
is added. Current and remembered known approaches remain ordinary adaptive
evaluations, not survey substitutions. Retain old known-target travel
budget and source rejection delay. Source discovery can clear that budget
according to the existing adaptive engine. A generic pause does not itself
block direct eligible drinking. No guarantee of discovering distant sources.

Cargo recovery: with a feasible unknown search of raw biological urgency
>=.55, defer new unrelated collection (harvest or Gather movement).
Do not erase cargo, pretend it is food, or reinterpret an unavailable
hub as reachable. A real existing gather evaluation that returns to a
known hub or delivers, with cargo, can receive a .72 score floor during
survey pause or when already at the hub; never boost it in the presence
of a known requestable water opportunity. Limit the boosted return window
to eight attempts then pause the boost for the configured retry duration;
actual delivery resets the window. Ordinary unboosted return may still
compete. No invented intermediate home route and no global pathfinder.
This can sacrifice delivery/harvest productivity and strand cargo when
memory cannot route home; carrying itself does not reduce movement cost
in current World physics. No optimization objective that treats delivery
as more important than every survival opportunity. Voluntary rest remains
the existing biological score and cost, mandatory rest remains absolute.
All thresholds are heuristic utility/tick parameters, not biology or
physical mass/energy units.

## API and bounded state

```ts
import {
  createSearchRecoveryState, decideSearchRecovery,
  resolveSearchRecoveryFeedback, restoreSearchRecoveryState,
} from './sim/agents/motivations/search-recovery.js';

let state = createSearchRecoveryState(agentId, completedTick);
// Caller owns the actual one-per-tick observation and memory updates:
const observedDiscovery = observeDiscovery(discoveryState, observation);
const result = decideSearchRecovery(localMotivationInput, state,
  observedDiscovery, motivationConfig, recoveryTuning);
// Commit only result.discoveryState, execute ONLY result.decision.action.
// Resolve actual World receipt; include actual movedTo for successful move.
state = resolveSearchRecoveryFeedback(result.nextState, feedback);
```

The returned base arbitration is explanatory; selectedGoal, evaluations,
decision and nextState are the candidate's authoritative request. The caller
must not also invoke the old adaptive controller or substitute a second
survey. State includes existing AdaptiveState (five goal records, at most
eight source records, one commitment and one pending feedback) plus eight
bounded scalar counters/timers, one optional completed-survey stamp and
one optional pending movement endpoint/survey stamp/return flag. Survey
and stagnation counters <=128, return attempts <=8, cumulative progress
counters saturate 65535. Retry intervals <=32 logical ticks. At most one
pending request, not an action history. Restore validates bounds and
identity/tick consistency; policy requires consecutive completed individual
ticks and matching observed discovery geometry and position. No extra
retained terrain map or unbounded history. Discovery state is separately
owned and already bounded to 640 array elements. Additional fixed state
O(1), scans fixed coverage array; at most two base evaluations (existing
source exclusion) plus one discovery proposal; temporary local graph
costs unchanged. No isolated runtime or heap measurement.

Actual feedback validates ID, tick, requested kind, actual kind/status
and existing drinking identity, sequence and actual relief. Successful
movement additionally requires actual endpoint equal to the request;
other outcomes cannot supply a move endpoint. Next observation must
match that endpoint for geographic credit. Existing receipt contract
and linear exactly-once state chain retained. Rejected, duplicate,
cross-agent and mismatched feedback fail closed. Caller trusts only actual
authority receipts, not policy intentions. Save/restore is validation, not
receipt authentication. Persist tuning with the individual snapshot and
do not change tuning mid-episode without deliberate migration.

## Integration contract

Future World Systems: explicit opt-in; create independent state at
initialization, ingest all genuine observations (even rest/work) once,
evaluate at the all-agents pre-action boundary, commit only selected
discovery proposal, execute in stable ID order. Apply actual consumption,
turnover and elapsed physiology through existing authorities exactly once;
then project real outcome and actual resolved own endpoint to feedback.
Commit recovery state once at completed boundary. Maintain enhanced
fail-stop behavior; don't retry a partially committed tick or replay
pre-feedback state. Base raw goal and actual score/adjustment, survey
episode counters, progress category and actual outcomes need separate
diagnostic fields. Do not enable by default without integrated QA.

Food remains unsupported in the current World interfaces despite merged
physical feeding foundation. Unknown food search shares survey budget
but is not relief. Once World Systems extends GoalEvaluation and
AgentAction/ResolvedAction, add source-specific food opportunity evidence,
actual own feeding capacity, profile/dose, and authoritative committed feed
receipt identity/sequence/actual hunger relief; never convert a search or
harvest into feeding. Update the reused adaptive feedback type and its
validation deliberately, and extend recovery feedback to count actual
positive feeding relief separately from thirst. Keep distinct food/water
known-route and rejected-source evidence, shared only generic survey cost.
Do not use future unfinished interfaces in this sprint. No nutritional
or hydration relief occurs in this module.

## Measurement method

The separate controller tests execute actual World actions and completeAgentTick
once in stable ID order, with all plans made before execution. Both arms
use identical local perception, memory, discovery and biological config.
The old arm substitutes its selected search-only movement with the existing
discovery proposal; the candidate owns that substitution itself. No
stepWorld, construction, hearth, thermal, turnover or enhanced scheduler
phase in either controller; compare paired controller rows rather than
claiming full World integration. Check total per-material mass and
source+body water, memory bounds, receipt identities, deterministic repeat.
Exact external geographic sets (including all movement revisits, search
no-new-sight and population union) are never available to policy. Search
no-new-sight counts current pre-action observation associated with movement,
not effect of the subsequent movement. The candidate's progress counters
instead attribute following observation to the preceding real survey.
Print GAIA_RECOVERY_PAIR and GAIA_RECOVERY_SENSITIVITY; report raw output
and parameter sensitivity, including regressions. No biological survival
claim from resource delivery or wider geographic coverage.
