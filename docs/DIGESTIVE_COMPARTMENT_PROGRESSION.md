# Digestive compartment progression — Biology Sprint 013

Base: 948d446fda8cb271f51b28f18931a7dc77c195ea. PR #82 is not a dependency.
This is an isolated experiment and proposed integration contract, not a
World stage, physical dissolution implementation or new physiology.
Read PHYSICAL_DIGESTIVE_REACTION_FOUNDATIONS.md,
COMPOSITIONAL_REACTION_FOUNDATIONS.md, DIGESTIVE_SOLVENT_SCHEDULING.md,
DIGESTIVE_SOLVENT_PROVISIONING.md and FINE_RESOLUTION_COMPARTMENT_TRANSPORT.md.

## Prospective accounting, not actual stock

digestive-progression.ts accepts a mutually exclusive hypothetical partition
of body water, pure digestive water, pure absorbed water, legacy crystals
and Chemistry's existing aqueous composition descriptors. It reuses
describeComposition, not a new chemical representation. No IDs, allocator,
inventory, persistent balance, receipt application or inference of
actual lumen stock. The caller is responsible for supplying a disjoint
scenario; duplicate descriptors cannot establish unique holdings.
Actual future observation must enumerate one authoritative owner index
with unique sample IDs, matching lifecycle and revision, and verify each
sample's exact component representation through Chemistry. Never append
a projected product to an unchanged actual inventory. The current
version-1 biological inventory cannot hold a composite.

Retained molecular water = body + pure digestive + pure absorbed + water
component of lumen. Hydrogen/oxygen bound in sugars are not free molecular
water. Future hydrolysis would consume molecular water and change solute
mass, not destroy elemental matter; this sprint does not perform it.
Combined digestive mass = crystalline food + pure digestive water + full
lumen mass, counting each component once. Retained food matter = crystals
+ all dissolved carbohydrate mass, not nutritional energy or original
food-equivalent mass after any chemical reaction. The absorbed role is
still pure water only. Body and crystal totals must be grid aligned;
actual per-sample grid checks remain the existing authority's responsibility.
Bounded exact ng sums reject overflow; report finite aggregate-water,
combined-digestive and crystalline mass caps independently. Mass caps are
scenario parameters, not validated gastric volume or physiology. No
mixed solution density, volume, phase stability or enthalpy is inferred.

Hypothetical example (ng): body 250000000000, pure digestive 125000000000,
crystal 125000000000, no absorbed water. Replacement of 31250000000
crystal and all pure digestive water by a composite of 156250000000
would leave 93750000000 crystal. Retained water stays 375000000000,
retained carbohydrate 125000000000, combined digestive 250000000000.
Only legacy crystalline space would increase by 31250000000. Actual
ingestion must eventually check both crystalline and combined headroom;
provisioning must eventually check both pure-owner and combined digestive
headroom; drinking must count embedded water toward retained-water cap.
Current live checks have no composite support: these changes need
coordinated Architecture approval and Chemistry's actual representation.
Do not enable composite matter until all these paths and restore validate
the same partition. Actual temperature and reference limitations are
unchanged; composition descriptors alone do not prove physical feasibility.

## Competing fine selection

comparePendingFoodRetention compares two proposals over the same actual
paired inventory, consumption, transport and completed provisioning/
turnover boundary. Existing food-linked reserve versus a conservative
experimental policy that retains all current pure digestive water while
any crystalline food remains. Both call the existing fine-selection
planner; both require a permitted route. No automatic choice,
reservation or cursor advancement. Only SolventTransport.advance commits.
The strict policy protects possible whole-sample candidates but can
indefinitely delay pure-water transfer if a crystal cannot be processed
because of heat, concentration, temperature or unavailable executor.
It is NOT recommended for unconditional World activation. No-food
surplus uses the original policy. A full absorbed pool, dry body,
pending turnover reserve, zero rate, sample temperature and unresolved
split continue to block or limit movement. Neither direction frees
aggregate retained-water cap; absorbed water is not body-water recovery.
Provisioning can compete with drinking headroom and turnover by moving
body water away; no return to body exists. Do not infer hydration relief
from redistribution. A capped provisioning target can fail to satisfy
a reaction demand even if actual total retained water is abundant.

Counterexample design: .125 kg crystals, .25 kg pure digestive water,
.125 kg body water, 25 C, 1:1 target. Original policy can move .125 kg
pure water into absorbed owner. Remaining .125 kg water cannot support
all .125 kg crystals under candidate 2 mol/kg domain, though below
the saturation ceiling. Strict retention would keep the whole .25 kg
candidate. This is a conditional screen only: heat authorization remains
absent. A smaller crystal batch may still be conditionally eligible.
Do not equate preservation of full-batch eligibility with proof of
future successful dissolution or improved survival. An indefinitely
blocked organism may need a future authorized return or alternate food
path; no synthetic relief, sink, retry debt or emergency bypass.

## Proposed future lifecycle (requires separate approval)

Stable individual ordering and existing World planning barrier remain.
Actual selected action -> actual turnover -> committed provisioning ->
fresh digestive formation assessment and explicit arbitration -> authorized
atomic dissolution, or explicit completed no-op -> re-observe actual
holdings and revision -> independently authorized residual pure-water
transport only if the controller permits -> existing elapsed biology and
feedback exactly once. Until composite-aware capacity and authorized
heat/transaction support exist, omit live dissolution and fine transport.
Do not take a favorable assessment as a reservation. An accepted batch
and any subsequent transport must use disjoint stock or fresh
post-commit observation; never reuse a stale proposal. Completion of a
no-op stage, if approved, advances only its existing or future explicit
serialized cursor; a rejected transaction must not advance. No silent
retries with alternate samples. World owns scheduling and fail-stop
semantics. Biology owns biological eligibility, retention and capacity
policy; Chemistry owns transaction and product representation; Physics
owns phase/concentration/reference/heat; QA independently audits actual
adjacent states. No new authoritative stage cursor is implemented.

## Receipt meaning and acceptance gates

A committed dissolution receipt must demonstrate actual source ownership,
lifecycle, agent/profile, interval, before/after revision, selected
crystal/solvent IDs and exact consumed/remainder ng, retired/created
IDs, composite owner and species, reference and endpoint, actual thermal
donors and settled heat, and accepted stage cursor. Verify actual
adjacent records and indexes, capacity of every affected owner,
elemental conservation, sensible and reference energy reconciliation
and unchanged unrelated holdings; no receipt-based stock creation.
Only committed crystal removal frees legacy crystalline space; combined
mass and retained water remain unchanged for binary formation. No
second ingestion relief, absorption, ATP, metabolic energy, nutrition
or hydration credit. Existing synthetic ingestion relief is not
extended. Unknown heat is a blocker, not zero cost. Unsupported
temperatures (including 37 C for the candidate reference) or concentration
must fail closed. No automatic mixing or partial candidate substitution.
The candidate physical experiment is quarantined; no relabeling/copying
into it for a biological result. Actual hydrolysis remains unsupported.

## Fixtures and verification

New independent fixtures exercise hypothetical before/after accounting,
multiple composition descriptors, capacity/overflow and invalid endpoint,
actual competition using existing executor, four repeated intervals with
paired restore and identical receipts, zero food/water, body reserve,
saturated absorbed target, unsupported temperature, noncanonical split,
replay and two individuals sharing one actual inventory revision.
Trace labels GAIA_DIGESTIVE_PROGRESSION_COMPETITION,
GAIA_DIGESTIVE_PROGRESSION_INTERVALS and GAIA_DIGESTIVE_PROGRESSION_INDIVIDUALS
are emitted from actual fixture execution; expected numbers are not
measured evidence until CI is retrieved. Future independent acceptance
must add actual composite conservation, aggregate cap rejection on
drink/feed/provisioning, committed/no-op/failed reaction intervals,
thermal failure rollback, mixed-owner restore and no duplicate lineage.
No live World change. Run npm test, npm run typecheck, npm run build;
review actual workflow results before acceptance.
