# World adaptive survival — Sprint 005

Opt in independently via createWorld options:
```ts
createWorld(42,{agentMode:'motivated',resourceMode:'physical',
 biology:{initial:{hunger:0,thirst:.95,fatigue:0,condition:1}},
 drinking:{sources:[{x:27,y:16,massKg:20,temperatureC:20}],
 doseKg:.5,bodyCapacityKg:1,thirstReliefPerKg:1.6},
 tickDurationSeconds:60,perceptionRange:2,
 waterTurnover:{lossMilligramsPerHour:500000},adaptive:true});
```
Omitted/false features preserve prior snapshot shape and policy. Turnover
requires physical drinking; adaptive requires motivated policy but not
drinking. Rate is explicit safe integer mg/hour, including zero. Duration
must map exactly to positive safe integer milliseconds (no rounding; values
whose floating point multiplication does not produce an exact integer are
rejected). The controller uses integer tick * durationMs, checks next endpoint
before mutation and does not accumulate floating time. Existing thermal
duration consistency still applies.

The single PhysicalConsumption instance registers one empty nonspatial waste
compartment per stable agent identity, waste-water:<agentId>. This is a
retained discharge accounting compartment, not a potable source, transport
to a remote tank, or total biological waste chemistry. No waste is exposed
to perception, ordinary cargo transfers or thermal contacts. Matter stays
in the same inventory. No automatic consolidation or treatment.

All observations and decisions precede action execution. In stable ID order:
resolve action (including committed drinking relief), advanceWaterTurnover
for [(tick-1)*ms,tick*ms], advanceIndividual for actual elapsed activity,
resolve adaptive feedback, publish latest completed outcome. Turnover uses
current inventory revision after the drink and any earlier agent operations;
its receipt is attached to lastOutcome even for zero movement; only positive
loss emits biology.water_lost, with interval, owner IDs, kg, movements,
revision, remaining balances and carry. Biology and sequence are not changed
by turnover. Capacity freed at the end is available at next planning. Direct
executor calls do not advance time, feedback or turnover.

AdaptiveState is the single commitment authority; goalState is a getter.
The engine's base arbitration is stored only as explanatory evidence (no
second nextState), actual selected goal/decision and adaptive evaluations
in adaptiveArbitration. Feedback uses real requested/actual/status and
committed drink target, sequence and relief, never inferred success.
The existing motivation property is only present for base mode; use
adaptiveArbitration in adaptive mode. All state is detached/frozen by the
existing APIs. No new knowledge inputs, algorithms or urgency rules.
 
Enhanced ticks have completedTick, phase and current agent ID. Preflight
checks safe time/cursors and registered population. Any exception after tick
start latches failed with the phase/agent/tick; already committed actions
and transfers remain committed. Subsequent stepWorld and direct executor
calls reject until the world is discarded/reset. A failed snapshot is
diagnostic, not a restorable completed boundary. No global transaction,
rollback, checkpoint recovery or crash-safety claim; do not retry a partly
completed tick. Existing disabled modes retain their prior behavior.
 
Browser independently toggles adaptive and turnover; turnover requires the
drinking checkbox, adaptive selects motivated policy. Rate defaults to
500000 mg/hour in the UI (synthetic), reset regenerates. Inspector separates
actual adaptive selection from base scores, displays evidence/retries/source
exclusions, feedback, waste kg, throughMs and latest committed loss.
 
Existing independent auditors remain scoped to their original assumptions:
motivated deprivation excludes drinking, turnover and adaptive; retained
water audit excludes turnover and adaptive. Original algorithms and
baseline tests unchanged. New integration fixtures observe both features.
No full World restore, metabolic water, food, replenishment, evaporation,
death or guarantee of source discovery. Rate and relief are synthetic
scenario parameters, not physiological claims.

## Finalisation against main 96a18f9

PRs #33 and #35 are incorporated without changing their files. Bounded
discovery remains an independent opt-in foundation; no World import or
activation. Independent turnover auditor is now used directly by test-only
wrappers around the real synchronous drink, advanceWaterTurnover and
advanceIndividual calls, capturing actual adjacent paired states and indexed
owner views. The observer checks actual success/exception, preserves the
authority methods, and independently verifies elapsed biology with no other
physical or consumption mutation. The repeat and contention fixtures check
every adjacent interval, including zero loss; long runs use the existing
completed-boundary observer to limit overhead. No production audit overhead.

The failed-turnover fixture now fails the actual inventory transaction
after a successful drink, checks the unchanged paired boundary on rejection,
and verifies the latched failure, no elapsed biology/feedback or loss event,
no cursor advance, one drink event, and rejection of subsequent ticks and
actions. This is injected transaction rejection, not a claim of crash-safe
persistence or global rollback. Existing standalone staged-split rollback
tests remain intact.

### Matched measurements (reviewed CI 46553738570)

Seed 42, 40 ticks, 14 agents, 60 s/tick, range 2, capacity 512,
thermal on, 20 kg at (27,16), initial thirst .95, .5 kg dose, 1 kg body,
1.6 relief/kg. All modes: 14 drinkers/14 commits, 13 delivered units,
10 unknown water searches, 23 known approaches, mean condition .998576.
Agent 136: (24,16) -> (25,16) unknown search t1 -> observed approach
(26,16) t2 -> (27,16) t3 -> .5 kg drink t4, relief .8,
thirst .954 -> .154 -> .155333, explore (28,16) t5.
With turnover, t4 loss .0078125 kg, body .4921875 kg.
Without turnover: 13 kg source/7 body/0 waste. With turnover:
13/2.615234375/4.384765625 kg, 527 positive loss intervals.
Both adaptive settings give these same short-run results.

Seed 7: 1000 ticks, 14 agents, 300 s/tick, range 2/capacity 32,
default biology, no thermal, 7 kg source at (26,17) 20 C (near) or
(1,0) 30 C (distant), dose .5 kg, body capacity 1 kg, relief 1.6/kg.
Turnover wherever enabled 500000 mg/hour. All eight rows: final
14/14 zero condition, no rejected drinks. Mode flags T=turnover A=adaptive.

| Location | T/A | Discoverers/drinkers | Drinks | Relief sum | Unknown search | Known approach | Delivered | Last delivery | Max full cargo run | Source/body/waste kg |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---|
| Near | off/off | 14/14 | 14 | 5.893333 | 10090 | 28 | 120 | 165 | 876 | 0/7/0 |
| Near | on/off | 14/14 | 14 | 5.893333 | 10090 | 28 | 120 | 165 | 876 | 0/0/7 |
| Near | off/on | 14/14 | 14 | 5.753333 | 5029 | 16 | 196 | 980 | 860 | 0/7/0 |
| Near | on/on | 14/14 | 14 | 5.753333 | 5029 | 16 | 196 | 980 | 860 | 0/0/7 |
| Distant | off/off | 1/1 | 1 | .8 | 10706 | 2 | 88 | 88 | 928 | 6.5/.5/0 |
| Distant | on/off | 1/1 | 1 | .8 | 10706 | 2 | 88 | 88 | 928 | 6.5/0/.5 |
| Distant | off/on | 0/0 | 0 | 0 | 5398 | 0 | 159 | 993 | 846 | 7/0/0 |
| Distant | on/on | 0/0 | 0 | 0 | 5398 | 0 | 159 | 993 | 846 | 7/0/0 |

Near first drink 54 and exhausted at 84 in all modes. Distant original
first drink 295; adaptive never observes dose-sized water. **Discovery
regression:** adaptive reduces searches and increases deliveries but
eliminates the one distant drink, and all conditions remain zero. More
delivery is not better survival. Do not enable adaptive by default.
Turnover alone changes physical partitions, not these decisions; finite
near stock exhausts before further drinks. No artificial relief or waste
reuse. Original matched snapshot digests are checked against QA's published
near/distant baselines.

### Repeated autonomous trace

Seed 42, 60 hourly ticks, range 0, 2 kg at agent 136's original tile
(24,16), capacity/dose .5 kg, rate .5 kg/hour, both enabled. No manual
action injection; other agents live. At each drink, actual turnover frees
the full capacity; no further consumption after tick 6.

| Tick | Action | Sequence | Drink/loss kg | Actual relief | End thirst | Source kg |
|---:|---|---:|---|---:|---:|---:|
| 1 | drink | 1 | .5/.5 | .8 | .23 | 1.5 |
| 2 | drink | 2 | .5/.5 | .23 | .08 | 1 |
| 3 | idle | 2 | 0/0 | 0 | .16 | 1 |
| 4 | drink | 3 | .5/.5 | .16 | .08 | .5 |
| 5 | rest | 3 | 0/0 | 0 | .16 | .5 |
| 6 | drink | 4 | .5/.5 | .16 | .08 | 0 |

Final source/body/waste 0/0/2 kg; 4 commits, total relief 1.35,
all 14 zero condition by end. All measured runs conserve per-material
mass exactly; largest observed simple-sum sensible-energy deviation
7.033348083496094e-6 J (thermal demo) within 1e-12 relative tolerance.
Near turnover max 1.3113021850585938e-6 J. No claim of exact floating
energy equality. Adjacent QA checks additionally use its independent
compensated accounting. No manual browser execution available; CI
typechecking/build only. No production performance benchmark; fractional
loss increases sample fragmentation, and preflight captures consumption
registry/cursors. Full restoration and recovery from partial ticks remain
out of scope.
