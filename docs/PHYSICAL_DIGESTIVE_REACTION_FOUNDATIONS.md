# Physical digestive reaction foundations — Biology Sprint 012

Base 3ae391f3c7494551de85fc73e3190769274dba1e; post-merge main CI
46811118350 passed 629/629. Independent read-only policies; no World
lifecycle change, no physical reaction executor, no changes to existing
provisioning, ingestion, turnover, physiology or chemistry. Read with
DIGESTIVE_SOLVENT_SCHEDULING.md, DIGESTIVE_SOLVENT_PROVISIONING.md,
DIGESTIVE_METABOLIC_COMPARTMENTS.md, FINE_RESOLUTION_COMPARTMENT_TRANSPORT.md,
CANDIDATE_PHYSICAL_DISSOLUTION.md and PHYSICAL_NUTRITION.md.

## Actual representations and authority gaps

| Stage/owner | Current actual representation | What is not yet authorized |
|---|---|---|
| Ingestion, digestive-food:<id> | Solid sucrose, exact 1/1024 kg samples | Chemical processing or automatic freeing of capacity |
| body-water:<id> | Liquid water on the same legacy grid | Off-grid withdrawal, implicit hydration or heat supply |
| metabolism-digestive-solvent:<id> | Pure liquid water in canonical integer ng encoding | Dissolved solute, mixed solution, unregistered replenishment |
| metabolism-absorbed-nutrients:<id> | Pure liquid water only | Absorption of nutrients, aqueous sugar stocks |
| Future digestive lumen | No actual registered composite | Any real biological formation or hydrolysis |

Ingestion moves actual matter and applies its existing synthetic relief
once. Dissolution would form one physical composite from selected retained
solid and liquid samples, with no alteration of molecular identity.
Hydrolysis is a separate balanced chemical reaction; absorption requires
actual permitted transport of nutrients and associated solvent. None of
the last three operations is established by ingestion or provisioning.
PhysicalInventory is the sole matter authority and PhysicalConsumption
the sole physiology/ingestion/provisioning/turnover authority. The
absorbed owner name is historical, not evidence of absorption.

The local and candidate dissolution experiments deliberately quarantine
their inventories (versions 2 and 3). Normal biological inventory
(version 1) cannot access their executors or composite holdings. Do not
copy physical stock into another inventory to obtain a reaction result,
or relabel an ordinary owner as a solution-candidate owner. Chemistry
must implement the future composition/atomic transaction representation
and agree a real biological authorization contract with Biology and
Architecture; Physics must approve the reference/energy/domain contract.

## Read-only formation screen

digestive-reaction-eligibility.ts exposes observeDigestiveBoundary and
assessDigestiveFormation. An explicitly registered provisioning individual,
paired live inventory/consumption, actual revision and modeled integer
interval are required. Provisioning and any registered turnover must
already be complete through the interval end. The observation reads
actual water balances (including aggregate cap), retained food and
turnover carry. It does not advance a cursor. A proposal can be
recomputed deterministically; it is NOT a reservation or completed stage.
No second matter ledger or independent physiology.

The version-1 policy specifies a maximum selected crystal mass rate
(ng/hour), a proposed empty composite destination mass cap, a proposed
combined digestive mass cap, minimum retained body-water and free
digestive solvent mass, and a provisional temperature window within
20–30 C. These are scenario screening parameters, no defaults, not
human anatomy or an empirical gastric model. The combined cap includes
all retained solid food and digestive pure water; a composite would
replace those selected components rather than add extra digestive mass.
The current screen assumes an empty proposed composite destination:
no biological composite is actually registered. The mass of retained
crystals and pure water before a hypothetical formation is unchanged
in aggregate afterward. Future occupied destination and composite
water/solute accounting require an approved representation.

Select an actual stable crystal ID and positive whole legacy quantum
aliquot, and a distinct actual whole pure digestive solvent sample.
No selection from body water, waste, absorbed water, another individual
or environmental sources. Validate source identity, phase, amount,
grid, representable partial crystal remainder, rate (BigInt), proposed
capacity, free-solvent reserve and body mass floor. Large holdings outside
the bounded 2^50 ng range reject rather than truncate. Absent food or
solvent can be observed without inventing stock; a missing selected
sample is invalid. No speculative partial substitution.

The screen separately reports:
- modeled saturation limit from Physics saturationSucroseNg at 25 C;
- the narrower binary candidate energy domain (exact integer comparison
  of selected sucrose molality against 2 mol/kg water using the chemistry
  molar mass registry);
- exact 25 C feed endpoint restriction of the candidate physical experiment
  and the scenario temperature window; no heating, averaging or rounding
  of feeds, no inference of organism temperature;
- conditional heat budget and approximate binary properties ONLY via
  merged planBinaryDissolutionReferenceBudget and describeSucroseSolution.

At 25 C, the rounded saturation limit is 2.113 kg sucrose/kg water,
whereas the candidate energy domain ends at 0.684594 kg/kg (2 mol/kg).
An equal-mass sucrose/water mixture is below modeled saturation but
outside the candidate energy domain. Thus Sprint 011's illustrative
1:1 solvent-to-food demand cannot be interpreted as sufficient solvent
for dissolving all retained sucrose under this reference. At least
about 1.46072 kg water/kg selected sucrose is required at that energy
domain boundary, not a biological hydration recommendation. Candidate
formation uses the +5850 J/mol dilute proxy and finite binary excess
term from Physics, not the +6140 local-direct or +2060 production
formation difference. See CANDIDATE_PHYSICAL_DISSOLUTION.md for the
scientific sources and reference domain. The 20–30 C screen and exact
25 C experiment are not a physiological operating temperature range;
even 37 C is not supported here. No finite mixed sugar hydrolysis
heat, activity or absorption mechanism is supplied.

conditionallyEligible means the requested batch passes the provisional
feed/rate/reserve/temperature/capacity screen; it does not include an
actual heat or reaction authority. All assessments have executable:false,
authorizedHeatJ:null, metabolicEnergyCreditedJ:0 and blockers
no-authorized-heat-settlement and no-biological-composite-executor.
A conditional budget is an estimate for the requested composition,
even if another independent eligibility bound fails. No authorized
heat source is registered; even a warm potable sample is not an
authorized thermal donor. Unknown heat is not a zero-cost reaction,
and stored dietary energy is not available heat. Future actual
settlement must identify distinct authorized donor records, validate
physical coupling and representability, account for their actual
energy change and commit it with actual reactants/products. If
unavailable or unsupported, the reaction remains blocked. No invented
enzyme, heat account, ATP, or actual mixed-sugar transformation.

## Independent fine solvent selection

fine-solvent-selection.ts proposes ONLY pure liquid water transfer
digestive-solvent -> absorbed-nutrients. Requires the actual existing
SolventTransport authority (new read-only object pairing guard),
matching individual/capacity/revision, exact transport start cursor,
explicit directed route permission and completed provisioning/turnover
at interval end. No alternate executor, new transport clock or automatic
call to advance. The existing executor alone commits actual transfer and
progresses its cursor. Policy is caller-owned configuration, not writable
matter state. No World activation.

Policy uses the same versioned food-linked provisioning policy, plus
an explicit minimum digestive reserve, minimum body-water reserve,
absorbed pure-water target, selection cap 1..64 and provisional
20–30 C temperature window. Caller must pass the same provisioning
policy actually used by the stage controller; this is a trusted
configuration boundary, not authenticated historical evidence.
Reserve is max(explicit minimum, existing capped food-linked target);
do not withdraw solvent merely to refill it on the next interval.
No positive proposal below the larger of explicit body mass floor,
provisioning reserve and one grid quantum for pending turnover carry.
This is conservative competing hydration protection, not thirst relief,
water return or regulation. Both solvent owners remain part of the
existing aggregate retained-water cap; transfer never frees total
drinking headroom.

Desired ng=min(actual solvent above reserve, absorbed target headroom
within registered capacity, exact floor of registered rate*duration).
Read stable ascending source IDs and select whole samples followed by
at most one partial canonical split. Stop on selection cap, temperature
block or unresolved partial split; retain any valid earlier prefix.
No search past blocked samples, numerical normalization, fractional
debt or repeated retry within an interval. Existing inventory validation
may still reject an otherwise valid proposal (allocator exhaustion,
thermal numerical resolution, intervening revision). Request is an
ordinary existing SolventTransportRequest; trusted caller re-plans at
the same fresh boundary and explicitly invokes transport.advance.
Empty selection can complete a no-op under the registered route.
Without permission, reject rather than authorize even a no-op.
Proposal evaluation has no effects. Executor revalidates actual
transaction constraints, but does not enforce this optional policy if
caller directly submits another request. Controller owns policy use
and stage ordering. Restore actual inventory, consumption and transport
snapshots together with unchanged policy; no new persistent ledger.
Bounded output does not imply constant-time owner scans.

## Proposed future reaction scheduling and receipt

World Systems owns current provisioning lifecycle. This branch does
not modify it or automatically add fine transport. For a later
Architecture-approved stage, after actual action, turnover and
provisioning commit, assess selected physical food/solvent. Prioritize
retention for any accepted reaction before competing fine transport;
current fine transport retains the configured food-linked target but
cannot reserve a future reaction batch. A future controller must
arbitrate exactly one accepted stage or explicitly allocate disjoint
resources and fresh revisions. The current screen has no authoritative
reaction interval cursor, accepted completion marker or execution
permission. Add a dedicated serialized stage cursor only with actual
reaction settlement; validate contiguous interval, expected revision,
permissions, actual stock/thermal identity and one accepted successor.
Blocked stage should commit only an explicit completed no-op when the
controller approves it; aborted physical transactions must not advance.
Do not infer action completion from a favorable proposal, relabel old
intervals or replay previously committed stages. Preserve existing
elapsed biology and feedback exactly once, fail-stop tick semantics,
stable IDs and maintenance scope.

Future actual receipt requirements (not an API implemented here):
agent/profile, interval, expected and committed revision, authorized
source/destination owners, actual consumed sample IDs/amounts, retained
grid crystal remainder, retired/created IDs and actual composite
component masses, reference ID, temperature/pressure, physical heat
source before/after and settled energy terms, capacity and elemental
checks, outcome and accepted cursor. Validate actual adjacent states,
not a planner projection. Consume real crystal and solvent together
under one atomic transaction; pure-water portion now in composite
must not also count in original pure owner. Future total water cap
must include embedded solution water and products. Only actual
committed crystal removal frees legacy digestive-food space, and
combined digestive capacity must prevent unbounded retention in new
owners. No receipt application to grant more food relief or energy.
Do not modify legacy audit scope; dedicated QA must independently
reconstruct actual adjacent records, component/element conservation,
reference-consistent heat, lineage, capacities, stage ordering,
rollback and deterministic restore. No change to Chemistry, Physics,
World, inventory internals or existing tests.

## Verification

Run npm test, npm run typecheck and npm run build. New tests include
reference screening of actual .125 kg retained food, selected .03125 kg
grid crystal and .125 kg whole solvent at 25 C; concentration, temperature,
heat authority, capacity, rate, foreign sample and missing stock checks.
The actual independent fine movement fixture retains .0625 kg food,
.125 kg digestive solvent and .25 kg body water; planned and committed
18,015,000 ng pure water via the existing executor leaves
124,981,985,000 ng digestive solvent, 18,015,000 ng absorbed solvent,
and unchanged 375,000,000,000 ng retained water. Test emits
GAIA_DIGESTIVE_REACTION_FOUNDATION with actual observed reference
budget (conditional only), committed transport and independent mass/
sensible-energy reconstruction. Tests compare actual snapshots,
deterministic paired restoration, stale/replay, reserve, rate,
permission, cap, temperature and unrepresentable split handling.
No actual dissolution or physiological change is performed. Report
verified CI measurements separately from these fixture expectations.
