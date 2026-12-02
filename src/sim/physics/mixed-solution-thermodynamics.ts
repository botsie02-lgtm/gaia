/** Research-only, finite carbohydrate composition and measured property evidence.
 * No inventory, reaction, reference migration, heat credit or phase authority. */
import { CANDIDATE_REFERENCE_ID, REFERENCE_CONTRACTS, assertReferenceCombination,
  referenceHessCycle, planVersionedCandidateBinary } from './reference-contract.js';
import type { ReferenceStamp } from './reference-contract.js';

export const INVERT_DENSITY_EVIDENCE=Object.freeze({
  id:'nbs-mono64-invert-density-25c-v1' as const,
  source:'Snyder & Hattenburg (1963), NBS Monograph 64, p.5, eq.8 and Table 3',
  doi:'10.6028/NBS.MONO.64',
  temperatureMilliC:25000,nominalPressurePa:100000,
  minSugarMassPercent:5,maxSugarMassPercent:40,
  // Polynomial in percent (not fraction), output g/mL.
  coefficients:Object.freeze([0.9970770,0.3827780e-2,0.1261903e-4,0.4235e-7,-0.1661e-9]),
  // Largest residual at the seven in-domain Table 3 observations, rounded up.
  observedFitResidualCeilingKgPerM3:0.042,
  uncertaintyKgPerM3:null, // residual is NOT a measurement uncertainty
  applicability:'pure water + equal dry masses of dissolved D-glucose and D-fructose; no sucrose',
});
export const INVERT_ACTIVITY_EVIDENCE=Object.freeze({
  id:'woodbury-et-al-invert-water-activity-25c-points-v1' as const,
  doi:'10.1111/1750-3841.16414',
  temperatureMilliC:25000,
  // Table 3; triplicate reported plus/minus, not a prediction interval.
  points:Object.freeze([
    Object.freeze({massPercent:15,waterActivity:0.9843,reportedPlusMinus:0.0008}),
    Object.freeze({massPercent:30,waterActivity:0.9585,reportedPlusMinus:0.0005}),
  ]),
});
export const HYDROLYSIS_CALORIMETRY_EVIDENCE=Object.freeze({
  id:'goldberg-tewari-ahluwalia-1989-buffered-hydrolysis-v1' as const,
  doi:'10.1016/S0021-9258(18)81744-6',
  medium:'0.1 M sodium acetate, pH 5.65, beta-fructofuranosidase approximately 1 g/kg solution',
  initialSucroseMolarityMolPerL:Object.freeze([0.027,0.035]),
  observedCompletionLowerFraction:0.9998,
  referenceFitJPerMol:-14930,referenceFit95HalfWidthJPerMol:160,
  fittedReactionDeltaCpJPerMolK:57,fittedReactionDeltaCp95HalfWidthJPerMolK:14,
  // Table II, negative sign for heat of reaction; 5–9 measurements per mean.
  points:Object.freeze([
    Object.freeze({temperatureMilliK:298150,measuredJPerMol:-15003,confidence95HalfWidthJPerMol:71}),
    Object.freeze({temperatureMilliK:304150,measuredJPerMol:-14523,confidence95HalfWidthJPerMol:79}),
    Object.freeze({temperatureMilliK:310150,measuredJPerMol:-14227,confidence95HalfWidthJPerMol:84}),
    Object.freeze({temperatureMilliK:316150,measuredJPerMol:-13948,confidence95HalfWidthJPerMol:85}),
  ]),
});
const MAX=2n**50n; // same bound as existing physical fine transport; not an allocator
const NG_PER_KG=1e12;
const REFERENCE=REFERENCE_CONTRACTS[CANDIDATE_REFERENCE_ID];
const MW=18015n,MS=342297n,MG=180156n,MF=180156n; // mg/mol
const MASSES=Object.freeze({water:MW,sucrose:MS,glucose:MG,fructose:MF});
const COMPONENTS=['water','sucrose','glucose','fructose'] as const;

export interface CarbohydrateComposition {
  readonly solventWaterNg:number;
  readonly sucroseAqueousNg:number;
  readonly glucoseAqueousNg:number;
  readonly fructoseAqueousNg:number;
  readonly temperatureMilliC:25000;
  readonly pressurePa:100000;
}
export interface HydrolysisProjectionRequest {
  readonly reference:ReferenceStamp;
  readonly initial:CarbohydrateComposition;
  readonly extentMicromol:number;
}
function exactFields(o:object,keys:readonly string[]):void {
  if(!o||typeof o!=='object'||Array.isArray(o)||Object.keys(o).length!==keys.length||
    keys.some(k=>!Object.hasOwn(o,k)))throw new TypeError('Unsupported mixture fields');
}
function mass(n:number):bigint {
  if(!Number.isSafeInteger(n)||n<0||BigInt(n)>MAX)throw new RangeError('Invalid or out-of-range mixture mass');
  return BigInt(n);
}
function finite(n:number):number {
  if(!Number.isFinite(n)||(n!==0&&Math.abs(n)<2**-1022))throw new RangeError('Unrepresentable quantity');
  return n===0?0:n;
}
function safeSigned(n:bigint):number {
  if(n>BigInt(Number.MAX_SAFE_INTEGER)||n< -BigInt(Number.MAX_SAFE_INTEGER))
    throw new RangeError('Unrepresentable reference energy');
  return Number(n);
}
function candidate(stamp:ReferenceStamp):ReferenceStamp {
  const checked=assertReferenceCombination('formal-hess',[stamp]);
  if(checked.referenceId!==CANDIDATE_REFERENCE_ID)throw new RangeError('Only candidate reference supported');
  if(REFERENCE.temperatureK!==298.15||REFERENCE.pressurePa!==100000||
    REFERENCE.speciesIdentity['water-liquid'].molarMassMgPerMol!==Number(MW)||
    REFERENCE.speciesIdentity['sucrose-aqueous'].molarMassMgPerMol!==Number(MS)||
    REFERENCE.speciesIdentity['glucose-aqueous'].molarMassMgPerMol!==Number(MG)||
    REFERENCE.speciesIdentity['fructose-aqueous'].molarMassMgPerMol!==Number(MF)||
    MS+MW!==MG+MF)throw new RangeError('Candidate identity changed');
  return checked;
}
function composition(c:CarbohydrateComposition) {
  exactFields(c,['solventWaterNg','sucroseAqueousNg','glucoseAqueousNg','fructoseAqueousNg',
    'temperatureMilliC','pressurePa']);
  if(c.temperatureMilliC!==25000||c.pressurePa!==100000)
    throw new RangeError('Only candidate reference endpoint conditions supported');
  const water=mass(c.solventWaterNg),sucrose=mass(c.sucroseAqueousNg),
    glucose=mass(c.glucoseAqueousNg),fructose=mass(c.fructoseAqueousNg);
  const sugar=sucrose+glucose+fructose,total=water+sugar;
  if(water===0n||sugar===0n||total>MAX)throw new RangeError('Require finite positive solvent and solute');
  return {water,sucrose,glucose,fructose,sugar,total};
}
function density(q:number):number {
  const a=INVERT_DENSITY_EVIDENCE.coefficients;
  return finite(1000*(a[0]!+q*(a[1]!+q*(a[2]!+q*(a[3]!+q*a[4]!)))));
}
/** Conditional composition description; the caller declares dissolved components.
 * No saturation, equilibrium, reaction rate or phase prediction. Unsupported
 * properties are null, never zero or filled with binary/ideal estimates. */
export function describeCarbohydrateMixture(stamp:ReferenceStamp,c:CarbohydrateComposition) {
  const reference=candidate(stamp),m=composition(c);
  const massesKg=Object.freeze({water:Number(m.water)/NG_PER_KG,sucrose:Number(m.sucrose)/NG_PER_KG,
    glucose:Number(m.glucose)/NG_PER_KG,fructose:Number(m.fructose)/NG_PER_KG});
  const moles=Object.freeze(Object.fromEntries(COMPONENTS.map(k=>[k,
    finite(massesKg[k]/(Number(MASSES[k])/1e6))])) as Record<typeof COMPONENTS[number],number>);
  const totalMoles=finite(moles.water+moles.sucrose+moles.glucose+moles.fructose);
  const moleFractions=Object.freeze(Object.fromEntries(COMPONENTS.map(k=>[k,moles[k]/totalMoles])));
  const molalities=Object.freeze({sucrose:finite(moles.sucrose/massesKg.water),
    glucose:finite(moles.glucose/massesKg.water),fructose:finite(moles.fructose/massesKg.water)});
  const massFraction=Number(m.sugar)/Number(m.total);
  const equalInvert=m.sucrose===0n&&m.glucose===m.fructose&&m.glucose>0n;
  const inDensityDomain=equalInvert&&100n*m.sugar>=5n*m.total&&100n*m.sugar<=40n*m.total;
  const densityKgPerM3=inDensityDomain?density(100*massFraction):null;
  const point=equalInvert?INVERT_ACTIVITY_EVIDENCE.points.find(p=>
    100n*m.sugar===BigInt(p.massPercent)*m.total):undefined;
  // Composition fractions are not activities. Only exact experimental
  // concentration points are returned; no interpolation, ideal substitution.
  const activity=point?Object.freeze({...point,modelId:INVERT_ACTIVITY_EVIDENCE.id}):null;
  return Object.freeze({reference,composition:Object.freeze({...c}),totalMassNg:Number(m.total),
    soluteMassFraction:massFraction,moles,moleFractions,molalities,
    densityKgPerM3,volumeM3:densityKgPerM3===null?null:finite(Number(m.total)/NG_PER_KG/densityKgPerM3),
    densityModelId:inDensityDomain?INVERT_DENSITY_EVIDENCE.id:null,
    densityFitResidualCeilingKgPerM3:inDensityDomain?INVERT_DENSITY_EVIDENCE.observedFitResidualCeilingKgPerM3:null,
    densityUncertaintyKgPerM3:null,waterActivityEvidence:activity,soluteActivities:null,
    mixedExcessEnthalpyJ:null,mixedHeatCapacityJPerK:null,
    phaseEquilibriumValidated:false as const,executable:false as const});
}
/** Read only the actual measured temperature points. Not candidate-tagged
 * formation enthalpy, not a pure-water mixture heat function or energy credit. */
export function inspectBufferedHydrolysisPoint(temperatureMilliK:number) {
  if(!Number.isSafeInteger(temperatureMilliK))throw new RangeError('Expected integer milliKelvin');
  const e=HYDROLYSIS_CALORIMETRY_EVIDENCE,p=e.points.find(x=>x.temperatureMilliK===temperatureMilliK);
  if(!p)throw new RangeError('No measured hydrolysis point at requested temperature');
  const deltaK=(temperatureMilliK-298150)/1000;
  const fit=e.referenceFitJPerMol+e.fittedReactionDeltaCpJPerMolK*deltaK;
  return Object.freeze({...p,evidenceId:e.id,medium:e.medium,initialSucroseMolarityMolPerL:e.initialSucroseMolarityMolPerL,
    referenceFitAtTemperatureJPerMol:fit,measuredMinusFitJPerMol:p.measuredJPerMol-fit,
    // Two separate marginal intervals; covariance not available. This is a
    // rectangle sensitivity, not a joint 95% interval or finite heat bound.
    marginalFitSensitivityHalfWidthJPerMol:e.referenceFit95HalfWidthJPerMol+
      Math.abs(deltaK)*e.fittedReactionDeltaCp95HalfWidthJPerMolK,
    candidateFiniteHeatJPerMol:null,candidateCompatible:false as const,executable:false as const});
}
/** Mass-balanced proposed hydrolysis of a candidate binary feed, including
 * partial inversion. Reference enthalpy is diagnostic; unknown product excess
 * blocks EVERY finite heat budget. No actual reaction or sample authority. */
export function projectFiniteHydrolysis(r:HydrolysisProjectionRequest) {
  exactFields(r,['reference','initial','extentMicromol']);
  const reference=candidate(r.reference),m=composition(r.initial);
  if(m.glucose!==0n||m.fructose!==0n||m.sucrose===0n)
    throw new RangeError('Only candidate binary sucrose feed supported for projection');
  if(!Number.isSafeInteger(r.extentMicromol)||r.extentMicromol<=0)
    throw new RangeError('Expected positive safe integer micromoles');
  const extent=BigInt(r.extentMicromol),s=extent*MS,w=extent*MW,g=extent*MG,f=extent*MF;
  if(s>m.sucrose||w>=m.water)throw new RangeError('Insufficient solute or retained solvent');
  // Use existing pinned binary domain and excess calculation only for INPUT.
  // The imaginary pure feed in this delegation is a reference calculation,
  // not another dissolution event or an energy transfer.
  const initial=planVersionedCandidateBinary(reference,{
    kind:'pure-crystal-plus-pure-water',crystalNg:Number(m.sucrose),solventWaterNg:Number(m.water),
    crystalTemperatureMilliC:25000,waterTemperatureMilliC:25000,finalTemperatureMilliC:25000,pressurePa:100000}).budget;
  const product=describeCarbohydrateMixture(reference,{
    solventWaterNg:Number(m.water-w),sucroseAqueousNg:Number(m.sucrose-s),
    glucoseAqueousNg:Number(g),fructoseAqueousNg:Number(f),temperatureMilliC:25000,pressurePa:100000});
  if(product.totalMassNg!==Number(m.total))throw new RangeError('Mass projection does not close');
  const h=referenceHessCycle(reference);
  const referenceChangeMicroJ=safeSigned(extent*BigInt(h.hydrolysisJPerMol));
  // Verify independently via pinned formation values on reacted aliquot.
  const hf=REFERENCE.formationJPerMol;
  const independent=extent*BigInt(hf['glucose-aqueous']+hf['fructose-aqueous']-
    hf['sucrose-aqueous']-hf['water-liquid']);
  if(independent!==BigInt(referenceChangeMicroJ))throw new RangeError('Reference cycle mismatch');
  const initialBinaryExcessJ=initial.excessEnthalpyJ;
  const knownSubtotalJ=finite(referenceChangeMicroJ/1e6-initialBinaryExcessJ);
  if(initialBinaryExcessJ!==0&&knownSubtotalJ===referenceChangeMicroJ/1e6)
    throw new RangeError('Initial excess term below numerical resolution');
  // Identifiability demonstration, NOT a mixing model:
  // an unknown cross contribution b*nG*nF/W has zero contribution on all
  // single-solute binary axes. Binary data cannot determine b. Report only
  // the multiplier and the coefficient magnitude that would equal the
  // published reference fit half-width (160 J/mol * extent). No b assumed.
  const n=r.extentMicromol/1e6;
  const factor=finite(n*n/(Number(m.water-w)/NG_PER_KG));
  const halfWidth=finite(n*HYDROLYSIS_CALORIMETRY_EVIDENCE.referenceFit95HalfWidthJPerMol);
  return Object.freeze({reference,initialComposition:Object.freeze({...r.initial}),product,
    extentMicromol:r.extentMicromol,consumedSucroseNg:Number(s),consumedWaterNg:Number(w),
    beforeMassNg:Number(m.total),afterMassNg:product.totalMassNg,referenceChangeMicroJ,
    initialBinaryExcessJ,productMixedExcessJ:null,sensibleChangeJ:0,
    knownSubtotalExcludingUnknownProductExcessJ:knownSubtotalJ,finiteHydrolysisHeatJ:null,
    crossInteractionSensitivity:Object.freeze({model:'identifiability-only' as const,
      multiplierMol2PerKgWater:factor,referenceFitHalfWidthJ:halfWidth,
      coefficientMagnitudeJkgPerMol2ForEqualShift:finite(halfWidth/factor),coefficient:null}),
    blockers:Object.freeze(['mixed-product-excess-enthalpy-unvalidated','mixed-heat-capacity-unvalidated',
      'solute-activities-and-phase-equilibrium-unvalidated','no-authorized-energy-settlement']),
    productionCompatible:false as const,executable:false as const});
}
