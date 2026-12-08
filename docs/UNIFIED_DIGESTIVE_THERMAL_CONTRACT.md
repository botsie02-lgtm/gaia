# Unified digestive thermal contract — Physics Sprint 014

## Scope and verified starting point

Base 0f39bbcb86194bc7749653ba2a1fc169c2fef70a, actual main at inspection.
Main CI 47969075273, job 147150237708, logs independently inspected:
717/717 tests, zero fail/skip/cancel, both syntax gates, standalone
typecheck and production build passed. Vite build 450 ms. PR #84 and
combined #89 merged. Read AGENTS.md, project brief, architecture,
roadmap, the Sprint 013 thermal, biological composite, compartment
progression, mixed-solution and reference-migration documents. Inspected
the merged Physics and Chemistry modules and Chemistry fixture tests.
Local git ls-remote failed DNS resolution; use GitHub Actions for full
repo test/typecheck/build. No unfinished branch dependency.

Three additive files only. This module is an isolated validation contract
for the existing Chemistry hypothetical scope. No live inventory adapter,
mutable ledger, World call site, executor, receipt application, migration,
dissolution, hydrolysis, absorption or metabolism. No new physical Cp,
conductance, heat account, or reaction energy.

## Common representation and domain

Existing Physics planDigestiveThermalEndpoint takes integer milliC for all
input feeds, but returns a cooled floating Celsius donor. Chemistry
proposeDigestiveDissolution accepts PersistentSample massKg and binary64
temperatureC; after the first formation, cooled temperature generally
cannot round-trip through milliC. Never round the donor, even for a new
plan. Use the existing Chemistry representation (binary64 Celsius) for
pure donor before AND after; exact 25 C for crystal/solvent and 25000 mC
for the composite. Preserve actual numeric donor state through JSON
round-trip, not a separate temperature ledger. Existing Physics planner
remains unchanged; it is an equivalence oracle on its integer input domain,
not a requirement to re-encode every temperature. New unified module
does not use the integer donor adapter. All pure masses must pass
transportKgToNg canonical encoding test, no normalization of arbitrary
kg; decode to exact ng, encode with transportNgToKg. Full selected
crystal holding (including remainder), whole selected solvent and
whole unchanged donor together <=2^50 ng, matching inherited Physics
bound (not a bound on all unrelated scoped holdings). Selected crystal
must be positive exact whole 976562500 ng legacy quanta with canonical
representable subtraction, enforced by Chemistry. All solute and water
components exact integer ng, one new composite ID, no duplicate
independent component holdings. Chemistry continues to enforce all
scope/lineage/owner/reserve/capacity/allocator checks.

Only crystalline solid sucrose, pure liquid water solvent and separate
pure liquid water donor. Feeds exactly 25 C, homogeneous binary endpoint
exactly 25 C/100000 Pa, donor 25–30 C inclusive but positive representable
heat available required. Candidate reference
calorimetric-reference-candidate-v1; use versioned planner and existing
binary property guard. Exact rational molality <=2 mol/kg solvent,
well below modeled 25 C saturation 2.113 kg/kg (energy cap 0.684594
kg/kg). No extrapolation, clipping, mixed sugars, residual dissolved
feed, vapor, precipitation, pressure correction, other donor substances,
or general mixing. Product Cp/density are inherited approximate
descriptors, not independently validated temperature trajectories.

## Finite donor and independent agreement

At nominal constant pressure, no non-PV work and reference endpoints,
Q=n*5850+n*(563.2*m-29.50*m^2) J. n=selectedNg/342297000000,
m=n/(waterNg/1e12). Reference and excess terms kept separate, no
second sensible increment at the reference endpoint. The candidate
dilute anchor is a provisional measured proxy, not an exact formation
enthalpy; see Sprint 010–013 sources. Production +2060, local +6140
and candidate +5850 are distinct conventions. No offset or credit.
Pin inherited pure Cp values (water 4182, sucrose 1240 J/kg K);
this is model compatibility, not new measured coefficients.
C=canonical donor kg*4182 J/K.
Available before=C*(T0-25), T1=T0-Q/C, actual prospective loss
=C*(T0-T1), available after=C*(T1-25). Require positive finite demand
and capacity, enough finite heat, 25<=T1<T0, finite resolved
loss agreeing with Q at 64 machine epsilons of movement scale.
No clamp, widening, arbitrary absolute tolerance or correction.
If a small movement in a large reservoir is unresolved, reject.
No positive finite-time transfer is implied even at the temperature
floor. No global sensible-energy offsets or dietary energy.

validateUnifiedDigestiveThermal first validates detached scope and
evidence, separately computes candidate demand and exact binary64
donor endpoint, then calls existing Chemistry prospective staging.
It compares actual hypothetical adjacent donor records (same identity,
owner, mass, phase; exact predicted temperature), reconstructed heat
loss, candidate reference and exact product components, retired
solvent and retained crystal mass. Checks total selected-system mass
with BigInt. The existing Chemistry projection also verifies full
scoped component conservation, lineage, capacities and reserves.
No calculation returned is actual committed heat. Same scope and
request deterministically return the same hypothetical result; no
reservation, new cursor or revision commit. Inputs unchanged.

Fixture: .25 kg crystal, .5 kg selected solvent, .5 kg reserve
solvent, 1 kg fixture donor at 30 C, select .125 kg crystal twice.
Each stage demand 2280.7688341112043 J by literal calculation.
First donor endpoint 29.454622469126924 C; second 28.90924493825385 C;
remaining sensible heat above 25 C 16348.462331777597 J.
Rounding first to 29.455 C would introduce +1.5788341111946096 J
into this donor; that is a numerical representation error, not
physical heat. Use original binary64 without rounding. Test actual
hypothetical records and independently reconstruct total heat over
both stages, including serialized restore and exact remaining IDs.
A near-depleted donor at 25.8 C permits one stage but not the second.
Tests include mass/phase/domain, alias/owner, stale, unsupported
reference, insufficient finite heat and huge donor numerical rejection.
No actual measurements of biological process.

## Thermal contact, freshness and rejection contract

captureUnifiedThermalEvidence requires explicit contact declaration
kind hypothetical-direct-contact, selected donor and solvent IDs,
donor owner and prospective composite owner. Donor role must be the
Chemistry prospective-heat:<token> fixture namespace; not body,
absorbed, waste, environmental or digestive water. Validate actual
scoped pure roles through Chemistry, all IDs disjoint. Evidence
binds full detached, sorted, validated scope (including lifecycle,
revision, allocator, policies, all records) and exact request using
canonical structural JSON strings. Object key order and original
sample order irrelevant. Fresh comparison detects changes even
at equal revision, including unrelated holdings or reserve policy.
This is structural fixture evidence, not cryptographic authentication,
a second inventory, physical contact proof, or permission. Its cost
is O(scope size plus key sorting); no scalability claim, no live
World use. A malicious caller can fabricate fresh fixture evidence;
the actual authoritative controller must provide real observation.
No timestamps, wall clock, random numbers, reusable authorizations,
stored energy or contact rate. All returned results remain
executable:false, contactDeclared:true, physicalContactVerified:false,
authorizedHeatJ:null, thermalConductanceWPerK:null,
nonReferenceDissolutionHeatJ:null, finiteHydrolysisHeatJ:null,
usableMetabolicEnergyJ:0, committedRevision:null inside proposal.

Future actual contact requires a separately approved controller
certificate with live inventory lifecycle and exact revision, actual
registered donor/recipient ownership, stable individual and interval,
authorized heat route and physical adjacency/coupling (including
appropriate contact geometry and time), donor reserve and phase,
actual permissible temperature and heat capacity, and exclusive
allocation against other stages. Finite energy is necessary but not
sufficient: actual conductance/heat-transfer duration, loss paths,
source replenishment and donor contact separation unknown. No assumed
human physiology or conductance. Re-observe after any competing
action; never allow old evidence or caller declarations to authorize
a live operation. Fail closed on missing/stale/foreign/aliased
evidence, missing actual contact or route, invalid state, capacity,
reference, concentration, insufficient heat or numerical failure.
For future actual publication all matter/energy changes and accepted
stage cursor must be atomic; no advance on rejected transaction,
no corrections or retries with substitute samples. This branch
cannot prove actual eligibility or publish such a transaction.

## Scientific uncertainty and follow-up evidence

Sprint 013 documented Gucker & Ayres (1937), doi:10.1021/ja01282a006
(solution heat capacity at 20/25 C); Darros-Barbosa et al. (2003),
doi:10.1081/JFP-120017845 (DSC binary solutions 5–65 C and
concentration in mass per solution volume); Starzak & Mathlouthi
(2006), https://www.sciencedirect.com/science/article/pii/S0308814605004590
(temperature-dependent Margules fit to multiple thermodynamic
properties). IUPAC Wadso & Goldberg (2001), PAC 73:1625–1639,
https://publications.iupac.org/pac/73/10/1625/index.html ,
is dilution evidence, not complete crystalline dissolution. Its
finite excess correlation differs from candidate 1974 anchor;
never add both excess temperature corrections and a bulk Cp
integral. Historical tables and pressure consistency still require
review; direct IUPAC PDF could not be retrieved in this session.

New identified evidence: Brown, Ziemer, Niederhauser & Woolley
(2005), J Chem Thermodyn 37:843–853, doi:10.1016/j.jct.2004.12.004,
NIST ThermoML https://trc.nist.gov/ThermoML/10.1016/j.jct.2004.12.004.html .
Experimental liquid sucrose-water apparent molar Cp (216 points),
apparent molar volume (132 points), temperature range 278.15–393.15 K,
sucrose molality 0.01–4 mol/kg, nominal 350 kPa. NIST identifies
direct differential scanning calorimetry and vibrating tube density.
These ranges intersect our proposed 20–30 C and m<=2, but pressure
differs and published ranges alone do not establish a complete grid
or uncertainties. Metadata and JSON archive availability checked;
individual values and uncertainty/covariance have not been independently
extracted or fitted. Do not silently substitute 350 kPa for 100 kPa.
At fixed composition, pressure dependence of enthalpy requires
dH/dp=V-T*(dV/dT)_p, and Cp pressure dependence requires
dCp/dp=-T*(d^2 V/dT^2)_p. Need validated pressure transfer or
explicitly separate diagnostic pressure domain. At constant
composition C_total=waterKg*Cp_water+n*apparentMolarCp_sucrose;
not dry-crystal Cp plus solvent Cp. Need independent crystalline
Cp and pure water Cp at consistent pressure; reference-compatible
bulk integral and calorimetric derivative checks at fixed mass,
including concentration dependence and uncertainty. Do not adopt
point estimate as universally applicable or extrapolate mixed sugars.
No coefficients are added. Nonreference endpoints remain rejected.
No assumed organism temperature, mixed finite hydrolysis or energy.

## Specialist handoff and CI

Chemistry: adopt common donor C representation and exact canonical
mass contract for future review; compare fresh actual adjacent
records and preserve identity. This branch calls existing Chemistry
hypothetical staging from an isolated Physics validator; do not
import validator into that staging module (would introduce a cycle).
Future shared lower-level pure thermal kernel may be extracted
only with coordinated review; no duplicate production authorities.
Biology: establish real donor source, reserves, thermal contact,
permission and interval policy; retain aggregate water and food
capacity obligations; no automatic body-water debit. World remains
inactive; QA should independently reconstruct actual adjacent records,
energy, history and failed prefix when authorized. Written handoff
only, no specialist approval claimed.

Run npm test, npm run typecheck, npm run build via Actions.
Six new tests expected, total 723 on verified baseline 717.
Actual results reported from exact head separately. No self-merge.
