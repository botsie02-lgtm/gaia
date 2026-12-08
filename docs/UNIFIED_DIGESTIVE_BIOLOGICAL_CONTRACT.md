# Unified digestive biological contract — Sprint 014

Starting main 0f39bbcb86194bc7749653ba2a1fc169c2fef70a; independently verified
main CI 47969075273, job 147150237708, 717/717, both syntax gates, standalone
typecheck and build. ICCC #90 (820b9ad65f3d011fea42314eb398287ab71931c7)
and #91 (29f9269f4821ebd8bf338c229f8d1f9208a953c7) reviewed as separate
draft proposals; no dependency or activation. Architecture V3 owns approval.

## Scope and identity

The isolated unified-digestive-contract.ts reuses Chemistry's
CompositeSnapshotProposal, restoreCompositeProposal, scopedBalances and
proposeDigestiveDissolution. No new material or thermodynamic model.
The supplemental pure body/absorbed records are hypothetical members
of the SAME lifecycle and monotonic allocator, not a second inventory
or actual World snapshot. No live stock is copied to the experiment.
They must be disjoint from all scoped live and referenced historical IDs,
under the allocator, and belong to exactly body-water:<id> or
metabolism-absorbed-nutrients:<id>. Body samples remain grid-aligned;
absorbed water may be canonical ng. The Chemistry scope already validates
food, pure solvent, product and distinct fixture heat owner. Neither
scope nor biological wrapper authenticates history; unrelated World
owners, waste, other individuals and retired IDs not in visible lineage
are outside this fixture. No schema migration, stock duplication, new
production capacity authority or receipt application.

Canonical proposed binary owner: metabolism-digestive-solution:<id>,
matching Chemistry. Earlier metabolism-digestive-lumen:<id> was a
hypothetical role, not an alias or second holding. Architecture must
approve a single production owner namespace. Each composite has one
ID and owner, components have no own IDs. Pure transport must reject
composites; no extraction of bound water via pure-water route.
Future union-aware owner queries and actual paired consumption
registration must validate the entire authoritative inventory once;
all paths including restore, maintenance, archive and capacity checks
must agree. Current pure-only World/PhysicalConsumption unchanged.

## Exact biological balances and capacity

Body + free digestive + pure absorbed + composite molecular water =
total retained water. Crystal + dissolved sucrose = retained food matter.
Crystal + free digestive + full composite = combined digestive mass.
External heat-source water and waste are not retained biological water.
Bound hydrogen/oxygen in carbohydrate is not molecular water.
Each sum uses BigInt, bounded to canonical 2^50 ng range. Separate caps
for body, free, absorbed, crystal, occupied composite, total water and
combined digestion. Legacy body/crystal capacities and samples preserve
grid, no normalization. Current proposed caps are finite scenario
engineering parameters, not measured anatomy or volume. No mixed
species support in this binary contract. Future mixed mass/energy
contract must be reviewed independently.

Drink upper headroom=min(body headroom, total retained headroom).
Feed upper headroom=min(crystal headroom, combined headroom).
Provision upper headroom=min(free solvent headroom, combined headroom).
Grid withdrawal, source/rate/reserve/carry, permissions, requested action
and actual representability further restrict these upper bounds; floor
legacy operations to quanta, never round up. Formation must include
occupied product capacity. Pure solvent-to-absorbed transfer changes
partition but not retained-water headroom. Neither free nor bound
digestive water restores body water. Food dissolution frees only actual
crystalline headroom and cannot evade combined cap. No new policy used
by current drinking, feeding or provisioning.

## Formation eligibility and competing demand

Read-only biological assessment requires exact profile/individual,
explicit hypothetical start/end, prior formation cursor=start, completed
provisioning=end and registered turnover=end if present, body mass floor
and pending carry backed by at least one legacy quantum. Rate check uses
integer selected crystal ng * 3600000 <= allowed ng/hour * duration ms.
Chemistry independently validates lifecycle/revision, actual selected
roles within the hypothetical scope, whole selected free solvent, grid
crystal aliquot and remainder, temperature/reference and occupied caps;
Physics' existing candidate models establish concentration and finite
heat. No other candidate substituted, no invented energy or donor.
Reject invalid or unsupported assessment without mutation; successful
result remains executable:false, committedRevision:null and
acceptedThroughMs:null. Caller-supplied stage markers are fixture labels
not evidence of execution or permission.

After hypothetical formation, residual transport upper bound =
min(max(0, remaining free solvent - minimum free reserve),
absorbed headroom). It does not account for additional food demand,
specific sample IDs, representability, permission, transport rate or
route, and is not a request or permission. Recommend formation-first
arbitration over blanket retention or unconditional transport; evaluate
remaining food-linked demand and supported next batch before selection.
Whole-sample solvent for the selected batch must not be split by a
competing action. If formation is blocked do not presume zero demand;
explicitly record reason, re-evaluate next interval; no unbounded retry
or permanent promise of successful dissolution. Strict retention may
starve a route indefinitely. No fallback to another source, use of bound
water, borrowing from body/absorbed/waste, or relief. Current World fine
transport disabled. Earlier actual pure transport fixture remains valid.

## Stages, receipts and future coordination

Keep stable all-individual planning barrier and action -> turnover ->
provisioning -> future approved formation arbitration -> actual atomic
Chemistry/Physics settlement -> fresh observation -> separately approved
residual transport -> once-only elapsed biology and feedback -> completed
tick -> eligible maintenance. No live changes in this sprint. Future
committed receipt must include lifecycle/profile/individual, contiguous
stage interval and accepted cursor, current and committed revisions,
all selected and remaining samples, one created composite and lineage,
actual distinct authorized donor(s), thermal before/after and energy
reference/closure, capacity and conservation evidence; QA reconstructs
from actual adjacent records. Positive commit increments revision and
cursor once, approved completed no-op advances only cursor, rejection
advances neither and must preserve earlier committed prefix. Current
hypothetical proposal does not establish atomicity or actual history.
No dissolution equals digestion: dissolution changes physical phase
without molecular conversion; chemical digestion requires balanced
hydrolysis; absorption needs separate actual transport of nutrients;
metabolism needs reaction and energy/work coupling. No ATP, enzyme,
calories, nutrition, condition, thirst/hunger relief or energy from
this contract. Existing ingestion relief unchanged.

Physics handoff: reuse unified donor-temperature/reference/energy
contract once approved; current Chemistry scope only 25 C feeds,
25–30 C fixture donor, 100000 Pa and supported binary concentration.
37 C is not supported. Unknown heat is not zero cost. Biology does not
approve contact geometry, donor access or energy tolerance. Chemistry
handoff: single union registry, exact sample/owner/lineage and occupied
product cap, distinct donor role and production authority; coordinate
all readers, persistence and migration before any activation. Neither
specialist's unmerged branch is imported. World/QA must validate
multi-individual disjoint scopes, full actual rollback and no-op,
survival and historical prefix independently.

## ICCC-0 physiological headroom and immediate interruption

investigation-headroom.ts is an isolated assessment over actual paired
PhysicalConsumption and PhysicalInventory, requires opt-in provisioning
and registered turnover. Other cognitive entities/legacy configurations
have no approved gate; do not infer physiological identity or headroom.
Read actual body physiology and body reservoir, aggregate water only as
diagnostic. Reuse actual Biology configuration and existing pure
advanceBiology as detached conservative full-intensity one-interval
projection. Reuse existing planTurnover at matching completed cursor
to project body-water loss without commit. Do not pretend the projected
state happened, grant relief, or conflate abstract need/energy scores
with measured joules. No actual action, mutation, new state or cursor.
No projected provisioning demand: future approved World adapter must
also check actual next-stage reserve, physical/route/action feasibility
and current normal action budget. Controller inputs and config are
trusted detached engineering observations, not authenticated by
inventory revision; revision alone is not physiological freshness.
World must bind agent, logical tick, current action-selection boundary,
actual config and exact committed physiology, check each tick, and
never reuse a prior assessment. No new curiosity action type.

Immediate veto when raw hunger, thirst or fatigue reaches the lower
of explicit urgency ceiling (at most .55, consistent with #91) and
actual model need threshold; also veto projected crossing during the
proposed interval. Condition at or below explicit positive floor,
insufficient actual or projected body-water floor (including carry),
unknown turnover timing, duration exceeding explicit cap, active
survival commitment or opportunity, mandatory rest, valid delivery,
nonoptional base action, unknown or failed normal feasibility or
energy budget all veto. Unknown boolean facts fail closed. A blocked
survival route is still a survival commitment: no curiosity override.
Positive gate is necessary only, not an action authorization.
Interruption takes effect at next selection boundary immediately;
never cancel already committed physical effects, repeat elapsed biology,
or treat censored feedback as failed discovery. Passive observations
may remain separately labeled per Intelligence proposal. No invented
hunger/thirst/fatigue reduction, energy credit or condition repair.

.55 is an engineering veto ceiling, not a measured organism threshold.
Condition floor, body-water floor and duration cap require explicit
profile/scenario choices; no universal defaults. Tests use .5 condition,
125 g body floor and one-hour horizon only as fixture values, not advice
for a real organism or live World policy. Biology's state variables are
normalized abstractions; no calorimetric energy store, actual metabolism
or validated physiology exists. Test independent positive opportunity
and protected negative controls; future QA must require zero protected
overrides, actual positive investigation under adequate resource
conditions, no degradation of survival/reacquisition, exact replay,
and unchanged disabled state. ICCC-1/2 require separate approval.

## Verification

Eight isolated tests cover prospective repeated formation and occupied
capacity, exact accounting and supplemental identity rejection, stage/
rate/reserve/heat/concentration failure, actual paired ICCC positive
read-only headroom and restored turnover comparison, all protected
flags, raw/projected threshold, water and condition floors, stale
revision/pairing/duration. Trace GAIA_UNIFIED_DIGESTIVE_PROPOSAL is
hypothetical; GAIA_ICCC_BIOLOGICAL_HEADROOM reports actual observation
and hypothetical projection (test commits turnover on restored copy
only). Expected 725 tests; actual CI must be retrieved. No World
activation, no metabolism, no physical dissolution, no curiosity.
