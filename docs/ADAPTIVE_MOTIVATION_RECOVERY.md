# Adaptive motivation recovery — Sprint 004

Opt-in standalone policy at `src/sim/agents/motivations/adaptive.ts`. The existing
`decideMotivatedAgent`, World controller, perception, memory, biology, drinking
executor and default modes are unchanged. This is deterministic reconsideration,
not general intelligence, learned physiology or proof of resource absence.

## Baseline

Main `f65cf12fc933a08680e307c494ddb9f29e0cb7e6`, PRs #26, #28 and #29 merged:
[combined main CI 46550871787](https://github.com/botsie02-lgtm/gaia/actions/runs/46550871787)
passed 292 tests, TypeScript and production build. Its existing
GAIA_MOTIVATED_AUDIT row exactly reproduced the Sprint 003 baseline before
adaptive changes, including the snapshot SHA-256
`783465fb47f4668d4d096c2274c0b843065a357da6f9d6405900d029b941bde9`.

Seed 7, 1000 ticks, three agents, physical resources, 300 modeled seconds/tick,
range 2, capacity 32, thermal and drinking disabled, event capacity 1:
2318 water-search movements, 927 consecutive full-cargo ticks, 27 delivered
units, last delivery tick 78, first zero condition tick 356, three agents
at zero condition at the end. No rejection: the problem is successful
movement without successful relief, not failed movement execution.

## Decision model

Reuse the base policy's five goals, rankMotivations, action cost, local
known-terrain routing, commitment parameters and actual drinking feasibility.
The base desiredGoal remains the highest raw urgency regardless of retry
or capacity restrictions. The adaptive selectedGoal and decision are the
actual requests; the nested base.selectedGoal/decision are explanatory
baseline arbitration, NOT what the executor should run.

Evidence for each goal separates cumulative unsuccessful attempts, rejected
requests, discoveries and completed outcomes. A water movement (even a
successful approach to a known source) is an attempt without relief.
A committed drink with positive actual thirstRelief is success; a zero-relief
drink does not count as satisfying thirst. Unknown food search cannot provide
relief. A real harvest, delivery or rest counts as a completed activity, not
as hunger/thirst relief or an estimate of fatigue reduction. Other movement
does not count as completed work or discovery. Forced rest replacing another
request is not charged as a failure of that goal. Rejected actions never
satisfy a need. The controller alone applies actual biological outcomes.

For a positive feasible request, adaptive score = base score minus
min(.24, .03 * relevant streak). Direct eligible drink has no streak
penalty and bypasses goal retry delays, but not source exclusion, reservoir
capacity, base feasibility or mandatory rest. The shared generic search
streak applies to both search-only food and water goals, using max(shared,
individual streak) rather than double counting. This avoids bypassing a
retry simply by renaming the same generic frontier movement. Ordinary
exploration remains a separate alternative (it may also choose the same
frontier step; it is not evidence of successful survival search).

Default fixed heuristic constants (logical ticks, not modeled seconds):

- Eight unresolved generic food/water search attempts, jointly or individually:
  set retryAt = tick + 12 and reset the exhausted streak.
- Twenty-four biological known-target attempts without relief: same retry.
  This is a travel budget, not an assertion that the route did not advance.
- Three rejected ordinary-goal attempts: same retry. Actual work/rest
  completion clears that goal's streak; successful ordinary movement alone
  does not clear it. Partial penalties expire after 12 ticks without attempts.
- Rejected drink: exclude the exact source from candidate planning until
  tick + 6, not from the agent's observation or memory.
- Retry is eligible at the indicated tick. Mandatory legacy energy/rest gate
  still overrides arbitration. Otherwise pick the best positive eligible
  score in base deterministic order, preserving bounded base commitment
  and switch margin only while the previous candidate remains eligible.

The base contract requires a dose-sized, reachable observed or remembered
water source and own freeCapacityKg >= doseKg. Known exhausted sources
are not candidates; visible evidence supersedes stale memory. Exclusion
filters a detached policy input and never edits original memory.
A new or changed positive local source stamp with sufficient own capacity
clears water's individual penalty/retry. A transition from insufficient to
sufficient own capacity clears that penalty and source exclusions too.
An unchanged remembered stamp is not a new observation. Known-target requests
are not subject to the shared generic-search retry; viable discoveries can
interrupt a search pause. Discovery counts represent new/changed dose-sized
local evidence, not globally unique discoveries or guaranteed reachability.
Quantity changes below the required dose do not count as useful discoveries.
Missing evidence is unknown. No map is learned from failed attempts.

## State and feedback interface

```ts
import {
  createAdaptiveState, decideAdaptiveAgent,
  resolveAdaptiveFeedback, restoreAdaptiveState,
} from './sim/agents/motivations/adaptive.js';

let state = createAdaptiveState(agentId, initialTick);
// At the next logical tick, after observeAgent and memory.update exactly once:
const plan = decideAdaptiveAgent(localMotivationInput, state, motivationConfig);
// Execute ONLY plan.decision.action, through the existing authoritative executor.
// Project actual receipt (see below); no physiology updates by this module:
state = resolveAdaptiveFeedback(plan.nextState, actualLocalFeedback);
// Restore from trusted serialized state with restoreAdaptiveState.
```

The version-1 state contains one individual ID and logical tick, existing
commitment, exactly five goal records, at most eight source stamps
(ID, observed/remembered coordinates, quantity, rejection retry tick),
a capacity flag, three shared-search scalars and at most one pending
request (goal, kind, local target ID, drinking sequence, search-only flag).
Counters saturate at 65,535, streak at 24 (shared at 8). Source retention
is deterministic and bounded; older evidence may be evicted and relearned,
especially with many visible sources. Stamps never provide a navigation
map or a source not admitted by the base observation/memory policy.
State and decisions are detached/frozen where constructed. Replay of the
same inputs is deterministic; restoration validates version, ownership,
chronology, field ranges, record bounds and pending request shape.
No clock, RNG, external dependency or global mutable policy state.

Feedback: agentId, tick, requested action kind, actual action kind
(or rejected), status succeeded/failed, optional drink {targetId,
sequence, relief}. A successful drink must have its actual committed
receipt with matching source identity and sequence, and relief in [0,1].
No non-drink outcome may carry relief. Feedback must match the pending
agent/tick/kind. One application clears pending; duplicates on the resulting
state, stale, cross-agent or mismatched feedback are rejected, and a
decision cannot proceed with unresolved pending state. This is a linear
state-chain contract, not cryptographic receipt authentication; callers
must not replay a saved pre-feedback state as a new commit. No physical
transfer, biological mutation, time advancement or global receipt lookup
occurs here.

## Future World integration (World Systems only)

1. Add explicit opt-in configuration. Leave existing modes and default
   drinking demonstration untouched. Initialize one adaptive state for each
   opted-in individual, and persist alongside the corresponding agent state.
2. At the current all-agents pre-action observation boundary, use the same
   observeAgent and memory update and detached own state, biological state,
   own drinking capacity/next sequence/dose and public policy configuration.
   Use only the returned adaptive decision, not base.decision.
3. Resolve existing action requests in stable agent ID order, then use the
   existing completeAgentTick once per individual. For feedback project that
   same ResolvedAction's agentId, tick, requested, kind and status. For
   actual drink validate the receipt agent, sourceOwnerId (deposit:<id>),
   and original sequence against the request; pass actual thirstRelief.
   A failed drink or forced rest has no drinking feedback. Commit the next
   adaptive state once, alongside the corresponding action resolution.
   Do not advance time or consume/apply relief a second time.
4. Expose raw desire, selected goal, base/adaptive scores, retry reasons
   and resolved outcomes separately in diagnostics; keep existing QA independent.
   Full reservoir is blocked by the existing physical contract. No automatic
   excretion, replenishment, eating, or new nutrition/hydration source exists.
5. Test opt-in integration, identical-seed replay, conservation, contested
   sources, feedback identity and exactly-once behavior before enabling by
   default. Save tuning/version and restore only corresponding trusted
   individual snapshots. Do not infer new discoveries from hidden sources.

## Measured fixtures

Run `npm test`; the new independent tests print GAIA_ADAPTIVE_COMPARISON
and GAIA_ADAPTIVE_DRINK. Both compare the original and adaptive decision
layers in matched controllers using actual World actions and completeAgentTick
biology. These do NOT use stepWorld or run construction, hearth or thermal
phases; they are not a fully integrated adaptive World benchmark.
The original deprivation controller matches the QA baseline exactly on the
listed metrics. Actual action receipts, not intentions, count movement,
delivery, harvest and rest. Each adaptive comparison is repeated for
determinism. The seed-42 drinking fixture runs one acting individual for
24 ticks, range 2, capacity 32, 300 seconds/tick; other agents remain
stationary, source initially hidden (27,16), 2 kg, dose .5 kg,
1 kg reservoir, 1.6 relief/kg, initial thirst .95.

[Shared-search implementation CI 46551912373](https://github.com/botsie02-lgtm/gaia/actions/runs/46551912373),
commit 63253c3, 302 tests passed, measured:

| Seed-7 matched controller | Original | Adaptive |
|---|---:|---:|
| Water-search moves | 2318 | 1160 |
| Food-search moves | 0 | 0 |
| Other moves | 157 | 713 |
| Rest actions | 486 | 1074 |
| Harvest actions | 30 | 42 |
| Delivered prototype units | 27 | 33 |
| Last delivery tick | 78 | 632 |
| Max consecutive full-cargo ticks | 927 | 907 |
| Raw desired-water agent-ticks | 2772 | 2772 |
| First zero-condition tick | 356 | 376 |
| Zero-condition agent-ticks | 1935 | 1875 |
| Final agents at zero condition | 3 | 3 |
| Final agents with full cargo | 1 | 3 |

The adaptive controller does not solve deprivation or cargo stalling.
It performs fewer survival-search moves, more rest, some additional
delivery and alternative movement, while preserving raw urgency. Some
alternative movements may be ordinary exploration rather than useful
resource progress; all final agents are still fully deprived (hunger/thirst
1, condition 0). All three end with full cargo, worse than the baseline.
First zero condition is 20 ticks later, not biological recovery. No
unsupported relief was applied. No rejected actions occurred in this
matched fixture; separate rejection fixtures exercise actual rejections.

Drinking-enabled comparison: both first see the source at tick 6, first
drink at tick 8, reconsider at tick 9, execute five unknown water-search
moves, commit .5 kg with .8 actual relief and end at thirst .31. Mass is
checked through actual reservoir/source state. No discovery delay in this
fixture; longer search budgets, sparse opportunities or rejected-source
pauses can delay useful discovery/relief in other scenarios. Unknown food
remains unsupported. The tests include actual competing drink requests,
source depletion, stale positive memories, failed proximity, changed local
source evidence, changed hypothetical permitted capacity, duplicate/mismatched
feedback and hidden-source isolation.

## Limits and next work

This is an opt-in heuristic with a fixed retry duration, not an optimal
survival policy. Repeated unknown searches are evidence of non-relief,
not proof that no water exists. A known approach can be delayed if its
travel exceeds budget. Source stamp eviction can forget previous
rejections; the existing memory and source authority remain primary.
No attempt is made to compute exact distance-to-relief, incremental
navigation progress or route novelty, and a successful exploration move
may revisit an old tile. Fixed state is O(1) per individual beyond existing
memory; decision calls the existing policy once, or twice when temporary
source exclusions are needed. This adds bounded record processing and
temporary local-input filtering, not a new global scan. Runtime/heap not
independently profiled. Evaluate multiple seeds, discovery distances and
tick durations before wider use; longer modeled ticks mean greater
deprivation per retry window. Neither final zero condition nor cargo
saturation is fixed by goal reconsideration alone.
