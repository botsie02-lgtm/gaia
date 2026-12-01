# Autonomous physical drinking (Sprint 003)

Opt-in example (52x34 world, accessible land):

```ts
createWorld(42, {
  agentMode: 'motivated', resourceMode: 'physical', biology: {
    initial: { hunger: 0, thirst: 0.95, fatigue: 0, condition: 1 },
  },
  perceptionRange: 2, tickDurationSeconds: 60, thermal: true,
  drinking: {
    sources: [{ x: 27, y: 16, massKg: 20, temperatureC: 20 }],
    doseKg: 0.5, bodyCapacityKg: 1, thirstReliefPerKg: 1.6,
  },
});
```

The scenario requires motivated policy, physical inventory and biology.
Default/false drinking preserves all prior modes, snapshots and perception
shape. No PR #26 dependency. All masses are explicit kg in multiples of
1/1024 kg; source temperatures 0–100 C are scenario liquid labels, not
phase equilibrium. Source positions must be distinct, passable and reachable
from the initial hub. Stable IDs allocated after existing entities; source
owners use deposit:<id> but are a separate water-source entity collection.
They remain registered even when exhausted. No water terrain supply.
Initial water is appended during inventory bootstrap, never a live creation
transaction; wood/stone IDs/calibration and cargo remain unchanged.
All registered living agents may drink at the same source tile. Body
reservoirs are registered empty under body-water:<agentId>, separate from
cargo, and never eligible for ordinary transfers or thermal contacts.
The configured dose is all-or-nothing; no partial grant or replenishment.

PhysicalConsumption is the sole physiological/cursor authority when enabled.
Agent.biology is a nonconfigurable getter, no writable duplicate; reservoir
and source mass derive from inventory. The World snapshot contains paired
inventory and consumption snapshots with matching revision, plus the
read-only agent physiology projection, config, source entities, memory,
goals and last outcome. The projection is redundant and must not be
restored as independent state. Full World restore is not implemented.
Body removal/spawning is unsupported while drinking is enabled; the
controller must not mutate registries or raw body holdings out of band.

Observation optionally includes waterSources only when enabled, with
stable ID, tile and observed availableKg. Memory uses the existing bounded
entry/restore API, current/stale/absent status, zero marks observed exhaustion;
missing or evicted means unknown. Constrained navigation retains at most one
additional priority water entry within the existing budget. Known water
routing reuses the BFS over current/remembered passable tiles; current
quantity/location/absence overrides old evidence. Select shortest reachable
dose-sized source, then observed over remembered, then ID. No hidden
coordinates or source list enters decisions. Own free capacity, next
sequence and public fixed dose are the only new internal policy inputs.
If full (less than a dose free), water goal is blocked; otherwise no known
reachable supply falls back to the existing frontier search. Drink uses
existing delivery action cost, remembered penalty and arbitration rules.
No food changes or fabricated availability.

Each tick observes/plans all agents first; stable-ID resolution checks the
registered agent/source, same accessible tile and scenario authorization.
Mandatory rest still takes priority. The drink action includes original
sequence; resolution captures current inventory revision (after earlier
agents' commits). PhysicalConsumption validates sequence, capacity, liquid
identity, availability and revision and atomically transfers mass, applies
relief and advances sequence. A rejected request has no effect on matter,
cursor, relief or success history. World never reapplies receipt relief.
The committed biology.drunk event records dose, source/body owners, sample
movements, sequence, revision, actual/mapped relief and thirst after relief.
The resolved receipt retains the committed DrinkingReceipt. Afterwards
completeAgentTick advances the sole authority exactly once for the full
modeled tick. Drink is awake baseline, not exertion/rest. Thus pre-action
thirst -> relief -> elapsed-time thirst; failed drinks receive awake baseline.
Direct privileged executor calls perform transactions but not elapsed time;
a repeat of the same drink action is rejected by its sequence, not silently
converted to a new drink. New sequences represent new physical transfers.

Browser checkbox explicitly selects and locks motivated/physical/biology;
disabling it leaves those selections available. Browser starts thirsty in
this scenario, with a source at (30,17), 16 kg at 20 C, .5 kg dose,
1 kg reservoir and 1.6 score/kg. Source blue outline (gray exhausted),
tile inspector shows samples/quantity, agent inspector shows body mass,
sequence, last committed drink, water memory, motivation/intent and outcome.
Playback speed remains independent of modeled duration.

Tests print GAIA_AUTONOMOUS_DRINK with actual tick-by-tick discovery,
navigation, first drinking and goal reconsideration, physical totals and
maximum modeled sensible-energy deviation. Tests also exercise contention,
memory/hidden-source isolation, rollback, capacity and replay. Existing
diagnostics remain for legacy/knowledge, disabled drinking; their original
action counters are unchanged. No general reliability/scaling claim.

Finite retained water is a temporary accounting abstraction. No waste,
metabolism, evaporation, replenishment, food, heat exchange with body,
condition healing or death. A full reservoir blocks further drinking even
if thirst increases. No guarantee of discovery with constrained memory.
Neither biological coefficients nor water doses are real physiology.

## Integration review correction (PR #29)

The initial replay fixture counted the entire World's drinking events after
a live tick. It now keeps the population active and independently checks
the original agent and the other source-tile occupant: one sequence-1
commit each, distinct reservoir owners, .5 kg retained each, no replay
relief/transfer for the original agent. Direct attempts use QA's unchanged
auditDrinkingBoundary, including invalid proximity/source, injected
transaction failure, duplicate and full reservoir. The autonomous fixture
checks every individual's state, cursor, event, body mass and receipt
movements at every completed tick, plus source depletion and QA's live
owner/index/mass/energy inspection. It records the first goal reconsideration
tick, not just the first drink. QA's original motivated audit is explicitly
drinking-disabled (omitted/false), with a fail-closed guard for drink requests
or outcomes; its original no-relief, no-target and action-count assertions
and report schema are unchanged. Drinking-enabled worlds require a separate
observer that accounts for committed relief before elapsed time. The
standalone consumption audit and all seven QA tests are unchanged.
