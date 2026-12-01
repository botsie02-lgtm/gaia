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

At the initial Sprint 007 baseline, food was unsupported in World despite
the independent physical feeding foundation. Finalisation against merged
World feeding extends the candidate without activating it; see the
mixed-consumption contract below. No nutritional or hydration relief
occurs in this module.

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

## Measured candidate comparison

Initial measured candidate 6898730: [CI 46565689944](https://github.com/botsie02-lgtm/gaia/actions/runs/46565689944),
382/382 tests passed. The paired old controller exactly matches the full
World seed7 near/distant AD principal metrics (drinks, geographic coverage,
cargo, blocked search, rest, delivery and condition). For other rows it
is still a matched partial controller, not a full World implementation.
Source positions use the original scenario builders. Seed42 and seed19
distant cases are additional evaluation cases, not a blinded holdout:
seed42 distant was previously measured by the discovery specialist.
Seed42 unavailable has no drinking enabled; exhaustion starts with 1.25 kg
and ends with .25 kg below dose. Seed7 near consumes all 7 kg in both arms.
The demo uses 40 ticks, 60 seconds/tick, memory 512 by default; other
configuration as in original builders, except thermal disabled for both
partial-controller arms. All runs 14 agents. No physiological relief
without actual consumption. All arrows existing AD -> candidate.

| Scenario (ticks) | Drinkers | Commits | Actual relief sum | First drink | Union sight | Individual sight | Source kg remaining |
|---|---|---|---|---|---|---|---|
| seed7-finite-near (1000) | 14→14 | 14→14 | 5.753333→5.753333 | 54→54 | 1455→1768 | 9961→21095 | 0→0 |
| seed7-finite-distant (1000) | 0→9 | 0→9 | 0→7.200000 | —→129 | 1489→1768 | 10523→21260 | 7→2.500000 |
| distant (200) | 0→2 | 0→3 | 0→1.806667 | —→43 | 1020→1723 | 4017→8358 | 20→18.500000 |
| 99-interior (300) | 2→9 | 3→12 | 1.806667→8.640000 | 123→67 | 1175→1744 | 5091→11575 | 5.500000→1 |
| 2026-distant (300) | 0→2 | 0→2 | 0→1.600000 | —→43 | 1413→1742 | 5916→11913 | 7→6 |
| 42-held-out (300) | 0→2 | 0→3 | 0→1.806667 | —→44 | 1310→1731 | 5942→11549 | 7→5.500000 |
| 19-held-out (300) | 0→2 | 0→3 | 0→1.806667 | —→44 | 1372→1719 | 5861→11686 | 7→5.500000 |
| unavailable (300) | 0→0 | 0→0 | 0→0 | —→— | 1310→1744 | 5942→11850 | —→— |
| exhaustion (200) | 2→2 | 2→2 | 1.600000→1.600000 | 1→1 | 1524→1768 | 9468→14437 | 0.250000→0.250000 |
| demo (40) | 14→14 | 14→14 | 11.200000→11.200000 | 1→1 | 199→199 | 1512→1512 | 13→13 |

| Scenario | All moves / revisits | Search-only moves / no-new-sight | Full cargo ticks / max run | Delivered | Voluntary / mandatory rest |
|---|---|---|---|---|---|
| seed7-finite-near | 8612→11359 / 4048→2802 | 5026→10020 / 3207→4521 | 10529→3575 / 802→877 | 208→117 | 5033→1681 / 0→761 |
| seed7-finite-distant | 8677→11465 / 3941→2680 | 5375→10541 / 3343→4759 | 11225→3833 / 740→874 | 187→93 | 5026→1695 / 0→689 |
| distant | 1919→2352 / 705→195 | 1232→2243 / 425→321 | 2097→185 / 176→108 | 51→7 | 782→292 / 0→137 |
| 99-interior | 2751→3379 / 989→288 | 1771→3279 / 745→515 | 3059→459 / 266→151 | 59→6 | 1327→648 / 0→144 |
| 2026-distant | 2711→3577 / 792→260 | 1792→3517 / 616→535 | 2996→494 / 249→248 | 78→0 | 1345→423 / 0→192 |
| 42-held-out | 2774→3532 / 882→255 | 1787→3429 / 614→608 | 3486→418 / 284→232 | 35→6 | 1328→471 / 12→180 |
| 19-held-out | 2744→3521 / 846→301 | 1792→3416 / 635→609 | 3099→403 / 271→210 | 55→9 | 1338→465 / 0→192 |
| unavailable | 2774→3582 / 882→259 | 1787→3582 / 614→614 | 3486→0 / 284→0 | 35→0 | 1328→414 / 12→204 |
| exhaustion | 1932→2357 / 509→394 | 1145→2224 / 392→611 | 1800→322 / 185→140 | 57→15 | 727→245 / 24→168 |
| demo | 492→492 / 54→54 | 10→10 / 0→0 | 160→160 / 16→16 | 13→13 | 0→0 / 0→0 |

| Scenario | Blocked search ticks | Final mean condition | Final zero-condition agents | Zero-condition agent-ticks |
|---|---|---|---|---|
| seed7-finite-near | 6771→1185 | 0→0 | 14→14 | 8085→8346 |
| seed7-finite-distant | 7247→1246 | 0→0 | 14→14 | 8750→8764 |
| distant | 1568→218 | 0.301875→0.332166 | 0→0 | 0→0 |
| 99-interior | 2357→354 | 0.028634→0.146726 | 12→7 | 264→246 |
| 2026-distant | 2408→390 | 0→0.025139 | 14→12 | 308→414 |
| 42-held-out | 2401→378 | 0→0.036101 | 14→12 | 308→418 |
| 19-held-out | 2408→372 | 0→0.036163 | 14→12 | 308→423 |
| unavailable | 2401→414 | 0→0 | 14→14 | 308→488 |
| exhaustion | 1445→246 | 0.352015→0.326008 | 0→0 | 0→0 |
| demo | 0→0 | 0.998576→0.998576 | 0→0 | 0→0 |

Seed7 distant recovery target reached (nine drinkers by tick 1000, first
tick129; eight drinkers in discovery-only full World). Nearby target
preserved (all 14, first tick54, identical relief); original accessible
demo all 14, same first drink and final condition. Seed12345 target met
(first tick43). Seed99 and 2026 improve final mean condition and drinkers.
However final zero-condition count for seed7 remains 14. The near
zero-condition agent-ticks increase 8085->8346 and distant 8750->8764,
the maximum consecutive cargo run rises despite fewer saturated agent-ticks,
and deliveries fall 208->117 and 187->93. Seed2026 and held-out cases
have more zero-condition agent-ticks despite fewer final zero-condition
individuals. Exhaustion mean condition falls .352015->.326008; unavailable
zero-condition agent-ticks rise 308->488 with no delivery. No-source
survey work costs effort and time, even when geographically novel.
These tradeoffs are not evidence of better universal survival. The
candidate reduces avoidable cargo acquisition as well as occasionally
unloading: reduced saturation alone does not demonstrate a better
return planner. In particular seed7 distant still has 3833 saturated
agent-ticks and a long 874-tick run, versus discovery-only 3707/928.
Do not enable by default.

The actual candidate progress counters for seed7 distant are 5895 novel
sight, 4422 approach-only, 216 no-credit successful surveys. One final
movement may not yet have a following observation, and rejections do not
produce a completed-survey stamp. This is approximate bounded evidence,
not exact distinct tile count or need satisfaction. Population coverage
of 1768 (all grid coordinates) does not imply every individual saw all
tiles, or found a source. All actual movement revisits fall 3941->2680,
but absolute search-only revisits increase 2122->2409 because survey
effort nearly doubles. Search no-new-sight fraction falls 3343/5375
to 4759/10541.

### Parameter sensitivity (seed7 distant, same partial controller)

Default settings chosen against generic discovery horizon/stagnation,
not hidden source coordinates. Each variant changes the named settings,
not the physical setup. This is a single-seed sensitivity study, not
a factorial causal decomposition or a selection of the maximum-drinker
configuration. No-switch-margin produced more drinks but has not been
evaluated across the other seeds; retain original margin default.

| Variant | Drinkers / first | Relief | Union | Search / blocked | Full cargo | Delivered | Voluntary / mandatory rest | Persist |
|---|---|---|---|---|---|---|---|---|
| default | 9 / 129 | 7.200000 | 1768 | 10541 / 1246 | 3833 | 93 | 1695 / 689 | 530 |
| short-budget | 1 / 329 | 0.800000 | 1766 | 5163 / 7659 | 750 | 110 | 5043 / 0 | 2833 |
| no-progress-credit | 5 / 177 | 4 | 1768 | 7197 / 5329 | 2481 | 117 | 4956 / 0 | 1912 |
| no-cargo-recovery | 9 / 129 | 7.200000 | 1768 | 10611 / 1253 | 4642 | 84 | 1768 / 612 | 534 |
| no-switch-margin | 11 / 125 | 8.800000 | 1768 | 10512 / 1209 | 2210 | 96 | 1724 / 708 | 2 |
| higher-rest-cost | 9 / 126 | 7.200000 | 1766 | 10527 / 1221 | 3488 | 104 | 1442 / 888 | 251 |

Short budget uses 8 attempts/12-tick pause; this changes two parameters
together and is not identical to AD. No-progress-credit disables
stagnation resets (coverage still measured). No-cargo-recovery removes
both collection defer and return boost. No-switch-margin sets margin
0 (stable equal-score ties can still persist). Higher-rest-cost uses
.15 vs .02; it is a utility sensitivity, not changed physiology.
Longer survey horizon and meaningful geographic credit strongly affect
discovery timing and opportunity. Cargo changes improve saturation but
did not change drinkers in this arm. Lower commitment margin can improve
discovery for this seed, but does not establish a universally better
margin. Rest cost shifts actual rest allocation and cargo/production
without changing count of drinkers in this arm. All variants still
finish 14/14 at zero condition. The candidate is not guaranteed to
outperform original discovery-only, especially in unavailable scenarios.

Reproduce with npm ci, npm test, npm run build (build includes
tsc --noEmit). For focused execution after npx tsc -p tsconfig.sim.json:
`node --test tests/adaptive-search-recovery-baseline.test.mjs`.
Raw CI rows include rejected actions, desired water, progress counters,
all move/revisit categories, final cargo and remaining water.

## Architecture finalisation — merged food and water contract

Architecture reviewed 94bc075df365469614d575339de97813330c3123, PR CI
46566564529 (384 passing). Main 1c32cc680704d59d2916f000b428a2a3c3ab9d03
contains #40–43; [combined main CI 46567516055](https://github.com/botsie02-lgtm/gaia/actions/runs/46567516055)
passed 413/413 tests, no failures/skips/cancellations, TypeScript and
production build. Incorporated main into the existing branch via
47ccb6e8d78d282c971ecb87f7b917fb27bff1cc, a two-parent merge built from
the exact main tree plus the three nonconflicting specialist files.

The merged motivation interfaces provide own feeding dose/free capacity,
biological profile and next feeding sequence, observed/remembered
food-source entities and the typed feed action. The merged adaptive
validator requires sequence for both feed and drink; the candidate now
copies the chosen action's original sequence, not an inferred counter.
Existing AdaptiveFeedback.feed and .drink are distinct actual receipt
projections. The controller checks source owner, agent, sequence and
foodProfileId against the selected request, then passes actual
hungerRelief or thirstRelief. The policy validates matching pending
kind, target, sequence and finite relief through resolveAdaptiveFeedback.
No receipt can be attached to a different action; failed feed has no
committed receipt or sequence advancement.

- Actual positive hunger relief resets the shared generic survey episode
  exactly as actual positive thirst relief does. Only the corresponding
  individual goal's adaptive success counter advances. A feed with zero
  hunger relief can still be a committed physical ingestion, advancing
  the authority's feeding sequence and finite digestive mass; it is
  unsuccessful need satisfaction, not rejected and not a survey reset.
  No synthetic relief, energy credit or digestion is inferred.
- The merged adaptive engine keeps water source retry stamps but does
  not yet keep food source retry stamps. The candidate adds a separate
  optional nutrition record: capacity flag and at most eight food-source
  stamps (id, x, y, availableKg, retryAt), deterministic ID-order
  ingestion, exact-grid quantity, same six-tick rejection restriction.
  Stable World food source IDs have immutable profile identity. Rejected
  feed excludes only that food ID from detached planning inputs;
  observations and memory remain genuine and unchanged. Changed local
  quantity/location or reopened capacity clears its restriction, as
  for water. A newly observed eligible dose-sized source or capacity
  reopening clears the individual food goal's retry/streak. Other
  remembered/observed eligible sources remain possible; no source
  stamp supplies a route or invents a food location. Older stamps may
  be evicted at capacity, as for water. This does not alter the merged
  adaptive.ts or ordinary motivation interfaces.
- When the registered digestive free capacity is below the dose, base
  food feasibility is blocked, including generic food search. Recovery
  never reopens a blocked capacity evaluation or suppresses raw hunger.
  Likewise body-water capacity is unchanged. No automatic digestion,
  absorption, metabolic energy, excretion or capacity release is
  implemented. With a zero configured relief coefficient and more
  digestive space, finite further commits can still be eligible under
  the merged contract; do not count them as biological progress.
- The existing cargo-return priority floor is withheld for either a known
  requestable food or water opportunity (previously water only). Mandatory
  rest and known source paths are preserved. All original survey horizon,
  stagnation, pause, cost, cargo threshold and commitment parameters
  remain unchanged. No world-specific benchmark route is added.

State version remains 1: the optional nutrition record is absent in
water-only snapshots and created only for a feeding-enabled projection.
Restore accepts prior version-1 water-only state unchanged and validates
the additional bounded record and pending-feed stamp when present.
Additional fixed space O(1): eight food stamps at most, no extra
terrain map or histories. Use trusted same-world configuration and
individual state throughout the linear feedback chain. The controller
still owns actual execution, independent consumption sequence identities,
turnover, elapsed biology, fail-stop and publication. No activation in
World, model, UI or production QA; future integration must use the
candidate only once per logical tick with genuine local feeding and
drinking capacity inputs.

New independent fixtures use actual World executor and completeAgentTick
with matched local observations and bounded discovery state, including
positive/zero relief, duplicate/mismatched feedback, real failed proximity,
contention, alternate known food, mandatory rest and cargo priority,
and mixed 100-tick population replay. These are partial controller
measurements, not an integrated candidate World mode. Test-only
relocations in the focused sequence/rejection fixtures are explicitly
controlled completed-boundary perturbations, not autonomous discovery.
The existing ten paired water cases, six full World baselines and five
sensitivity cases retain their original scenario builders, metrics
and assertions. Productivity/condition limitations above still apply.

### Measured finalisation results

Merge-only 47ccb6e, [PR CI 46578582919](https://github.com/botsie02-lgtm/gaia/actions/runs/46578582919),
422/422 passed, TypeScript and production build passed. Direct comparison
of the 21 GAIA_RECOVERY_FULL/PAIR/SENSITIVITY JSON rows against reviewed
PR CI 46566564529 found no field or state-digest differences.

Compatibility/test revision 9906716, [PR CI 46578996209](https://github.com/botsie02-lgtm/gaia/actions/runs/46578996209):
428/429 tests passed. The single failure was a new test's JavaScript
loop variable shadowing (ReferenceError before executing contention),
not an action or conservation assertion. Corrected only that fixture
in bc71e5a. Build was skipped by the failing job. The complete 21
water measurement rows including digests still matched the reviewed
revision exactly; no changes to water baseline results, candidate
results or sensitivity results.

Actual mixed 100-tick matched-controller results, 14 individuals,
seed42, initial hunger/thirst .95, 300 modeled seconds/tick, range 2,
memory 32; 4 kg registered sucrose at (27,16), .125 kg dose, .25 kg
digestive capacity, synthetic 1.6 hunger relief/kg; 20 kg water at
the same tile, .5 kg dose/capacity, 1.6 thirst relief/kg. One individual
starts at mandatory-rest energy threshold. No turnover, thermal or
environmental phases. Actual paired replay digest equality, no fake
relief or injected consumption in this population controller.

| Metric | Observed |
|---|---:|
| Distinct feeders / committed feeds | 14 / 28 |
| Distinct drinkers / committed drinks | 14 / 14 |
| Actual hunger relief sum | 5.6 |
| Actual thirst relief sum | 11.2 |
| Food source / digestive kg | .5 / 3.5 |
| Water source / body kg | 13 / 7 |
| Food capacity-blocked agent-ticks | 1313 |
| Water capacity-blocked agent-ticks | 1341 |
| Mandatory rests / rejected actions (all kinds) | 12 / 8 |

All per-material masses accounted exactly each tick; both independent
sequence counters checked for every resolved action. No feed or food
search when digestive capacity insufficient; no drink or water search
when water capacity insufficient. The controlled one-agent mixed
fixture committed drink sequence 1 and feed sequences 1,2; .5 kg water
and .25 kg food retained with both capacity evaluations blocked for
30 subsequent ticks. Zero-relief feed advanced the physical feeding
sequence without a biological success count or survey reset.
This verifies compatibility, not integrated candidate World behaviour
or the elimination of deprivation. Seed7 distant still nine drinkers,
first tick129, 3833 cumulative full-cargo agent-ticks, 93 deliveries;
all 14 end at zero condition. Near all 14 drinkers, first tick54.
Existing productivity/condition tradeoffs, no-source cost and long
cargo-full runs remain; opt-in only.
