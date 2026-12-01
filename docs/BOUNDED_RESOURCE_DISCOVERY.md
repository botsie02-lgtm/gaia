# Bounded resource discovery — Sprint 005

## Scope and baseline
Base 4b49d19, PRs #30–32 merged; combined main CI
https://github.com/botsie02-lgtm/gaia/actions/runs/46552918885 passed 323 tests.
Diagnostic-only commit 1e3ff27, CI
https://github.com/botsie02-lgtm/gaia/actions/runs/46553433067 passed 324 tests.
Before production changes, the unchanged full World reproduced QA seed 7
near (14 drinkers), distant (1 drinker, first sight 293, first drink 295,
6.5 kg remaining), and seed 12345 distant (2463 water search moves,
zero discovery, drinks or delivery). All 14 agents, range 2/capacity 32,
300 modeled seconds/tick; seed 7 1000 ticks, seed 12345 200 ticks.
Uses the unchanged scenario builders from benchmark-drinking.mjs.

Per-agent external diagnostics retain exact sets ONLY for evaluation,
not policy inputs. On successful unknown water-search movement ticks,
compare current pre-action observation to that observer's earlier
observations (not a claim that the ensuing move discovered terrain).
A forgotten edge is a missing known-terrain neighbor of any reachable
known tile whose coordinate was previously observed by that individual.
These are repeated edge instances per tick, not unique coordinates.
Revisits are actual move endpoints visited earlier. Disconnected home
means observed or non-absent remembered hub not reachable in the
current/remembered passable graph; not global unreachability.

|Baseline|Water search moves|Revisits|No new sight|Forgotten/previously unseen edges|Disconnected hub|Loaded search|Homeward while loaded|
|---|---:|---:|---:|---|---:|---:|---:|
|7 near|10090|4110|5792|188525/31889|7341|2855|1421|
|7 distant|10706|4352|6223|174483/34328|9185|1534|759|
|12345 distant|2463|166|317|33185/17596|1570|0|0|

Existing regional pressure is a small decaying hash sketch; mean per-agent
pressure in seed 7 distant was about 36.5–37.5 during searches, vs
13.6–14.7 in seed 12345. It cannot identify specific forgotten tiles.
Seed 7 repeats substantial coverage and retains disconnected routes;
seed 12345 has few positional revisits yet misses a distant source.
Generic frontier ranking has no persistent survey waypoint and may apply
ordinary cargo/home bias to biological search: normal exploration is reused
by decideMotivatedAgent, and even the terrain-only alternative retains
cargo and other navigation metadata. The score branches can favor home,
search origin, and proximity to hub. No causal claim that all homeward
moves are erroneous or that this alone caused either failure; 12345
carries no cargo, and broad coverage may still miss a particular site.
Per-agent trace rows include reachability, novelty, movement endpoints,
cargo and pressure. Exact selected frontier endpoint is not exposed by
the old interface; edge counts describe available local choices.

## Opt-in API
New independent src/sim/agents/navigation/discovery.ts. No imports of
World runtime, other agent state, inventory or source registry. Existing
memory, perception, agents, motivation, model, World, UI, CI, and diagnostic
modules are unchanged.

```ts
import {
  createDiscoveryState, observeDiscovery, planDiscovery, restoreDiscoveryState,
} from './sim/agents/navigation/discovery.js';
let state = createDiscoveryState(agentId, {width, height});
// At each pre-action observation boundary:
state = observeDiscovery(state, observation);
// Only for an eligible unknown-resource search alternative:
const plan = planDiscovery(observation, memorySnapshot, state);
// If selected, use plan.decision (if non-null), commit plan.nextState.
// Otherwise retain the observation-updated state.
```

This is a pure state transition; no module-level mutable data, random
source or clocks. Inputs must be matching, trusted individual projections,
same world and tick, public geometry; chronological observations required.
Restore validated JSON with restoreDiscoveryState. Snapshot version 1,
one owner ID, geometry, tick, last observed self position, one target index,
age/best Manhattan distance/stagnation, and four bounded arrays:
256 unsigned 32-bit words (8192-bit two-hash approximate sight membership),
64 uint16-range coverage counts, 64 uint8-range waypoint attempt counts,
256 uint8-range hashed actual self-position visit counts. 640 numeric array
elements, logical packed payload 1472 bytes plus scalar fields. JS arrays,
objects, JSON representation and allocator cost are larger; not measured
heap. No exact retained terrain/object map or extra AgentMemory entries.
The bitset contains no terrain or source identity, never authorizes movement,
and may give false positives; distinct observation counts can undercount.
It is monotone for one state lifetime; no false-negative guarantee for
history before initialization. Visit/attempt counters decay by halving
each crossed 256-tick epoch (up to eight shifts). Saturate safely. Stationary
resampling does not increment visits; genuinely new observations can still
update sight. This is additional explicitly bounded auxiliary state, not
an unchanged byte budget.

Survey waypoints are an 8x8 evenly spaced lattice over PUBLIC bounds,
including edges, generated without source locations or global terrain.
Favor under-observed regions/points, fewer attempts and diversified
long transects using deterministic ID-dependent tie variation. Points
do not imply an actual resource, passability, or visibility. Retire a
target when its tile is actually present in the current projection, after
64 observed position changes or 16 without improved Manhattan distance.
Other actions may contribute real observed progress; stationary repeated
rejections are not counted as movement. Future feedback can handle blocked
actions more explicitly. The waypoint may be impassable or occluded;
failure does not imply resource absence.

BFS over remembered non-absent terrain plus current terrain (current wins).
Choose from reachable known passable routes, minimizing goal distance,
path length, hashed visit pressure and rewarding likely novel missing
adjacent edges. Missing or evicted terrain is not automatically new:
the sketch estimates historical sight. Known routes may be used to cross
previously explored areas, no movement along unknown terrain. A zero
range or no known move yields null. The module never requests drinking,
invented resources, harvest, delivery, or rest. It receives no cargo or
hub bias. Known water feasibility/quantity/sequence stays in
knownWaterRequest and the existing executor; observed exhaustion or
absence supersedes stale resource evidence.

The first candidate 4964b7f (CI 46553935048, 325 tests) used region
centres and retired by proximity: seed 7 distant 2 drinkers, first sight
738; seed 12345 still zero. The revised general lattice and actual
sighting retirement b15d5ba (CI 46554220850, 329 tests) cover edges as
well as interiors. No source-specific route or coordinates in policy.
Independent seed 99 interior fixture added after the revision.

## Matched partial controller results
Measured on 9e458bc, CI
https://github.com/botsie02-lgtm/gaia/actions/runs/46554379573
(330 tests, successful build). Both arms use observeAgent, AgentMemory,
decideMotivatedAgent, stable-ID executeAgentAction, completeAgentTick
once, and depleted ordinary deposit cleanup. Candidate substitutes only
selected search-only obtain-water/food movement when plan returns a move.
Other decisions, known approach/drink, rest and commitment unchanged.
Actual water commits and body/source reconciliation, total physical mass
at each tick, memory capacity, and no rejected survey movements checked.
No construction, hearth or thermal phases in either arm: not a complete
World integration or full replacement of QA's richer conservation audit.
Baseline controller matched the principal QA rows. Seed 99 candidate
report is repeated and equal. All runs 14 agents, 300 seconds/tick,
range 2/32 except zero sight 0/32. Seed 7 default initial biology;
other 300-tick cases initially thirsty .95, as is seed 12345. Seed 99
interior site setup chooses reachable land closest to 20% width/70% height;
other distant fixtures use existing QA farthest reachable builder.

Available discovery means observed at least one full dose; sighted
includes exhausted or below-dose sources. First ranges among successful
individuals, not censoring failures as successes. Arrows before -> after.

|Scenario|Ticks|Available discovery / drinkers|Commits|First available sight (range)|First drink (range)|Remaining kg|
|---|---:|---|---:|---|---|---:|
|7 near|1000|14/14 ->14/14|14->14|1–17 ->1–17|54–84 ->54–84|0->0|
|7 distant|1000|1/1 ->8/8|1->8|293 ->127–994|295 ->129–996|6.5->3|
|12345 distant|200|0/0 ->2/2|0->3|— ->41–43|— ->43–45|20->18.5|
|99 interior|300|6/6 ->9/9|6->13|47–286 ->59–276|49–288 ->61–278|4->.5|
|42 distant|300|0/0 ->2/2|0->3|— ->42–44|— ->44–46|7->5.5|
|2026 distant|300|0/0 ->2/2|0->2|— ->41–43|— ->43–45|7->6|
|unavailable|300|0/0 ->0/0|0->0|—|—|0|
|below-dose|300|0/0 ->0/0|0->0|—|—|.25->.25|
|zero sight|200|1/1 ->1/1|2->2|1->1|1->1|19->19|

Both below-dose arms saw the source with all 14 agents; no full dose.
Zero sight allows same-tile perception and drinking, no survey movement.

|Scenario|Water searches|Revisits|No new sight|Union sight tiles|Deliveries|Full cargo agent-ticks|max full run|Mean condition / zero agents|
|---|---|---|---|---|---|---|---|---|
|7 near|10090->10081|4110->2510|5792->4682|1615->1767|120->120|3103->3103|876->876|0/14 ->0/14|
|7 distant|10706->10257|4352->2385|6223->4653|1725->1768|88->88|1234->3707|928->928|0/14 ->0/14|
|12345 distant|2463->2285|166->175|317->311|1188->1724|0->7|0->185|0->108|.271132/0 ->.328516/0|
|99 interior|3456->2740|619->222|887->377|1430->1751|3->12|239->604|198->151|.012620/13 ->.163266/7|
|42 distant|3576->3335|560->252|905->564|1460->1731|0->6|0->418|0->232|0/14 ->.036463/12|
|2026 distant|3567->3505|559->261|947->499|1358->1745|0->0|0->494|0->248|0/14 ->.024593/12|
|unavailable|3576->3576|560->267|905->592|1460->1744|0->0|0->0|0->0|0/14 ->0/14|
|below-dose|3576->3576|563->287|899->607|1548->1741|0->0|0->0|0->0|0/14 ->0/14|
|zero sight|0->0|0->0|0->0|14->14|0->0|0->0|0->0|.332929/0 ->.332929/0|

Coverage is population union, not shared individual knowledge. Seed 7
distant summed individual sight counts 14662->21187; seed 12345 7064->8481.
Peak memory entries 32 in both arms except zero sight 2; mean about
31.90–31.98 in nonzero range, 1.14 at zero. Seed 99 earliest discovery
is later even though more agents eventually discover. No rejected
survey moves. Unknown resource does not imply global absence. Seed 7
six agents never see source; 12345 twelve never see it; all seed 7 agents
reach zero condition. Cargo saturation worsens in several scenarios,
including seed 7 distant. No availability or survival guarantee, and no
claim that unavailable search should continue forever; higher-level
adaptive arbitration owns retry budget/alternatives. No adaptive controller
comparison in this sprint. No body turnover enabled; do not infer relief
from mere exploration or condition from real physiology. No browser,
isolated runtime or heap profile.

## Future integration contract
World Systems and Intelligence may add an explicit opt-in policy flag.
Initialize state per individual at world creation; restore only with
matching world, geometry and individual. Ingest the trusted pre-action
Observation once, including during work/rest. Evaluate known water
feasibility first (current observed data wins), own drinking capacity,
mandatory rest and any adaptive retry/exclusion constraints. Use survey
as a pure alternative only for unknown search, never override reachable
known source requests or force a blocked goal. Preserve selected goal,
actual request and feedback consistency; if using adaptive state, create
pending feedback from the actual substituted request, resolve it exactly
once, and do not count survey movement as discovery or relief. Existing
controller still owns actual execution, completeAgentTick and all physical
transactions. Commit nextState only for selected candidate, not speculative
plans; a declined plan leaves only the observation-updated state.
Current adapter replaces selected search-only moves, does not reopen
base-blocked search goals. Future integrated evaluation must check
adaptive retry behavior, current source exhaustion, genuine relief,
conservation, construction and deterministic snapshots. Keep default
policy and existing QA diagnostics unchanged.

Time O(V+640) for observation transition; plan O((C+V) log(C+V)+64 log64+640)
for local map/BFS, scoring/sorting and validation, temporary space
O(C+V+640), fixed extra retained state independent of world size/ticks.
Hash collisions and finite lattice resolution limit completeness; larger
worlds may need hierarchical budgets. Bounded counters and target limits
are heuristics, not learned or optimal search. Test with npm test;
GAIA_DISCOVERY_BASE, GAIA_DISCOVERY_TRACE and GAIA_DISCOVERY_PAIR rows
in CI logs reproduce these comparisons.
