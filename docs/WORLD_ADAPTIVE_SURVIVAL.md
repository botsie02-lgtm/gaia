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
