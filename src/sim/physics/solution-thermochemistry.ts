/** Candidate reference network and bounded binary budget. Never an executor.
 * No production registry change; see docs/CONSISTENT_SOLUTION_THERMOCHEMISTRY.md. */
import { getSpecies } from '../chemistry/index.js';
import { getMaterial } from '../materials/index.js';
import { ENERGY_REFERENCE } from './energy-accounting.js';

const GLUCOSE=-1262190; // IUPAC/IUBMB 1994 Table I, rounded J/mol
const WATER=-285830; // CODATA
const ISOMERIZATION=2780; // Tewari & Goldberg 1984
const HYDROLYSIS=-14930; // Goldberg et al. 1989
// Terekhova et al. 2004, Table 1: dilute proxy for infinite dilution.
const DISSOLUTION=5850;
const FRUCTOSE=GLUCOSE+ISOMERIZATION;
const SUCROSE_AQ=GLUCOSE+FRUCTOSE-WATER-HYDROLYSIS;
const SUCROSE_CR=SUCROSE_AQ-DISSOLUTION;

export const SOLUTION_THERMOCHEMISTRY_REFERENCE=Object.freeze({
  id:'calorimetric-reference-candidate-v1' as const,
  temperatureK:298.15,pressurePa:100000,
  convention:'chemical-standard-ideal-dilute-solute-pure-solvent' as const,
  formationJPerMol:Object.freeze({'sucrose-solid':SUCROSE_CR,'sucrose-aqueous':SUCROSE_AQ,
    'water-liquid':WATER,'glucose-aqueous':GLUCOSE,'fructose-aqueous':FRUCTOSE}),
  dissolutionJPerMol:DISSOLUTION,hydrolysisJPerMol:HYDROLYSIS,
  isomerizationJPerMol:ISOMERIZATION,netHydrolysisOfCrystalJPerMol:DISSOLUTION+HYDROLYSIS,
  measuredDissolutionJPerMol:Object.freeze([5760,5850,6140]),
  productionCompatible:false as const,executable:false as const,
});
const NG_PER_KG=1e12, MAX=BigInt(Number.MAX_SAFE_INTEGER);
const REF=ENERGY_REFERENCE.temperatureC;
const MS=BigInt(getSpecies('sucrose-solid').molarMassMgPerMol);
const MW=BigInt(getSpecies('water-liquid').molarMassMgPerMol);
const MG=BigInt(getSpecies('glucose-aqueous').molarMassMgPerMol);
const MF=BigInt(getSpecies('fructose-aqueous').molarMassMgPerMol);
if(MS!==BigInt(getSpecies('sucrose-aqueous').molarMassMgPerMol)||MS+MW!==MG+MF)
  throw new RangeError('Incompatible stoichiometric mass registry');

function fields(o:object,allowed:readonly string[]):void {
  if(!o||typeof o!=='object'||Array.isArray(o)||Object.keys(o).some(k=>!allowed.includes(k)))
    throw new TypeError('Unsupported thermochemistry input');
}
function mass(n:number):bigint {
  if(!Number.isSafeInteger(n)||n<0)throw new RangeError('Expected nonnegative safe integer ng');
  return BigInt(n);
}
function safe(n:bigint):number {
  if(n>MAX||n<-MAX)throw new RangeError('Quantity exceeds safe integer range');
  return Number(n);
}
function positive(n:number):bigint {
  const v=mass(n);if(v===0n)throw new RangeError('Expected positive quantity');return v;
}
function temperature(t:number):number {
  if(!Number.isSafeInteger(t)||t<20000||t>30000)throw new RangeError('Unsupported pure-feed temperature');
  return t/1000;
}
function reference(t:number,p:number):void {
  if(t!==25000||p!==100000)throw new RangeError('Only 25 C, 100 kPa solution endpoints supported');
}
function finite(v:number):number {
  if(!Number.isFinite(v)||(v!==0&&Math.abs(v)<2**-1022))throw new RangeError('Unresolved energy');
  return v===0?0:v;
}
function add(a:number,b:number):number {
  const v=finite(a+b);
  if(a!==0&&b!==0&&(v===a||v===b))throw new RangeError('Energy term lost to rounding');
  return v;
}
function sensible(kg:number,cp:number,t:number):number {
  return finite(kg*cp*(t-REF));
}
/** Explicit comparison to current production registry; differences are not energy accounts. */
export function compareSolutionReferences() {
  const solid=getSpecies('sucrose-solid').formationEnthalpyJPerMol;
  const aqueous=getSpecies('sucrose-aqueous').formationEnthalpyJPerMol;
  const legacyDissolutionJPerMol=aqueous-solid;
  const legacyHydrolysisJPerMol=getSpecies('glucose-aqueous').formationEnthalpyJPerMol+
    getSpecies('fructose-aqueous').formationEnthalpyJPerMol-aqueous-
    getSpecies('water-liquid').formationEnthalpyJPerMol;
  const combustionProducts=12*getSpecies('carbon-dioxide').formationEnthalpyJPerMol+11*WATER;
  return Object.freeze({legacySolidJPerMol:solid,legacyAqueousJPerMol:aqueous,legacyDissolutionJPerMol,
    legacyHydrolysisJPerMol,legacyNetJPerMol:legacyDissolutionJPerMol+legacyHydrolysisJPerMol,
    candidateSolidJPerMol:SUCROSE_CR,candidateAqueousJPerMol:SUCROSE_AQ,
    direct6140DifferenceJPerMol:6140-legacyDissolutionJPerMol,
    candidateDifferenceJPerMol:DISSOLUTION-legacyDissolutionJPerMol,
    candidateCombustionJPerMol:combustionProducts-SUCROSE_CR,
    legacyCombustionJPerMol:combustionProducts-solid,
    productionCompatible:false as const});
}

export interface BinaryDissolutionBudgetRequest {
  readonly kind:'pure-crystal-plus-pure-water';
  readonly crystalNg:number;
  readonly solventWaterNg:number;
  readonly crystalTemperatureMilliC:number;
  readonly waterTemperatureMilliC:number;
  readonly finalTemperatureMilliC:25000;
  readonly pressurePa:100000;
}
/** Pure binary final state at reference T. Uses measured dilute proxy plus
 * published finite-concentration excess enthalpy; no solution Cp extrapolation.
 * All selected crystal dissolves, or reject; no clipping/rate/authorization. */
export function planBinaryDissolutionReferenceBudget(r:BinaryDissolutionBudgetRequest) {
  fields(r,['kind','crystalNg','solventWaterNg','crystalTemperatureMilliC','waterTemperatureMilliC',
    'finalTemperatureMilliC','pressurePa']);
  if(r.kind!=='pure-crystal-plus-pure-water')throw new RangeError('Unsupported feed identity');
  reference(r.finalTemperatureMilliC,r.pressurePa);
  const crystal=positive(r.crystalNg),water=positive(r.solventWaterNg),total=safe(crystal+water);
  const tc=temperature(r.crystalTemperatureMilliC),tw=temperature(r.waterTemperatureMilliC);
  // n = massNg / (molarMassMgPerMol * 1e6); m = n / waterKg.
  // Exact guard on m <= 2 mol/kg, below IUPAC 25 C polynomial limit 2.2.
  if(crystal*1000000n>2n*MS*water)throw new RangeError('Binary molality outside supported range');
  const soluteMol=finite(Number(crystal)/Number(MS)/1e6);
  const molality=finite(soluteMol/(Number(water)/NG_PER_KG));
  // IUPAC 1974, VI/5, relative apparent molal enthalpy at 25 C.
  const excessJPerMol=finite(563.2*molality-29.50*molality*molality);
  const diluteReferenceJ=finite(soluteMol*DISSOLUTION),excessEnthalpyJ=finite(soluteMol*excessJPerMol);
  const crystalSensibleJ=sensible(Number(crystal)/NG_PER_KG,getMaterial('sucrose').specificHeatJPerKgK,tc);
  const waterSensibleJ=sensible(Number(water)/NG_PER_KG,getMaterial('water').specificHeatJPerKgK,tw);
  const initialSensibleJ=add(crystalSensibleJ,waterSensibleJ);
  const finalSensibleJ=0; // exactly at reference, NOT a claim that solution Cp is zero
  const chemicalAndMixingJ=add(diluteReferenceJ,excessEnthalpyJ);
  const requiredHeatIntoSystemJ=add(chemicalAndMixingJ,-initialSensibleJ);
  return Object.freeze({referenceId:SOLUTION_THERMOCHEMISTRY_REFERENCE.id,
    kind:'conditional-binary-budget' as const,solventWaterNg:Number(water),dissolvedSucroseNg:Number(crystal),
    totalMassNg:total,soluteMol,molalityMolPerKgWater:molality,excessJPerMol,diluteReferenceJ,excessEnthalpyJ,
    crystalSensibleJ,waterSensibleJ,initialSensibleJ,finalSensibleJ,requiredHeatIntoSystemJ,
    temperatureMilliC:r.finalTemperatureMilliC,pressurePa:r.pressurePa,
    productionCompatible:false as const,executable:false as const});
}

export interface ReferenceChainRequest {
  readonly kind:'standard-reference-only';
  readonly availableCrystalNg:number;
  readonly solventWaterNg:number;
  readonly extentMicromol:number;
  readonly temperatureMilliC:25000;
  readonly pressurePa:100000;
}
/** Exact finite mass projection accompanying a STANDARD-state Hess cycle.
 * No finite-concentration heat for mixed product, even for very dilute feeds. */
export function planDissolutionHydrolysisReferenceChain(r:ReferenceChainRequest) {
  fields(r,['kind','availableCrystalNg','solventWaterNg','extentMicromol','temperatureMilliC','pressurePa']);
  if(r.kind!=='standard-reference-only')throw new RangeError('Physical hydrolysis energy unsupported');
  reference(r.temperatureMilliC,r.pressurePa);
  const available=positive(r.availableCrystalNg),water=positive(r.solventWaterNg),extent=positive(r.extentMicromol);
  const before=safe(available+water),crystal=extent*MS,usedWater=extent*MW;
  if(crystal>available||usedWater>=water)throw new RangeError('Insufficient crystal or retained solvent');
  const remainingWater=water-usedWater,remainingCrystal=available-crystal;
  const glucose=extent*MG,fructose=extent*MF;
  // Deliberately narrow reference fixture: total final solute molality <= 0.01.
  // Not an experimentally validated finite-mixture energy domain.
  if(2n*extent*100000000n>remainingWater)throw new RangeError('Reference chain exceeds dilute fixture domain');
  const intermediateMass=water+crystal,productMass=remainingWater+glucose+fructose;
  if(intermediateMass!==productMass||productMass+remainingCrystal!==BigInt(before))
    throw new RangeError('Reference chain mass does not close');
  // Integer J/mol times integer micromoles = integer microjoules.
  // Independent formation sums use BigInt before converting the differences.
  const hf0=extent*BigInt(SUCROSE_CR+WATER);
  const hf1=extent*BigInt(SUCROSE_AQ+WATER);
  const hf2=extent*BigInt(GLUCOSE+FRUCTOSE);
  const dissolve=extent*BigInt(DISSOLUTION),hydrolyze=extent*BigInt(HYDROLYSIS);
  if(hf1-hf0!==dissolve||hf2-hf1!==hydrolyze||hf2-hf0!==dissolve+hydrolyze)
    throw new RangeError('Hess cycle does not close');
  const dissolutionReferenceMicroJ=safe(dissolve),hydrolysisReferenceMicroJ=safe(hydrolyze);
  const netReferenceMicroJ=safe(dissolve+hydrolyze);
  const intermediate=Object.freeze({solventWaterNg:Number(water),sucroseAqueousNg:safe(crystal),
    totalMassNg:safe(intermediateMass),temperatureMilliC:25000});
  const product=Object.freeze({solventWaterNg:safe(remainingWater),glucoseAqueousNg:safe(glucose),
    fructoseAqueousNg:safe(fructose),totalMassNg:safe(productMass),temperatureMilliC:25000});
  return Object.freeze({referenceId:SOLUTION_THERMOCHEMISTRY_REFERENCE.id,kind:r.kind,
    extentMicromol:r.extentMicromol,temperatureMilliC:r.temperatureMilliC,pressurePa:r.pressurePa,
    beforeMassNg:before,afterMassNg:safe(productMass+remainingCrystal),remainingCrystalNg:safe(remainingCrystal),
    dissolvedCrystalNg:safe(crystal),consumedWaterNg:safe(usedWater),intermediate,product,
    dissolutionReferenceMicroJ,hydrolysisReferenceMicroJ,netReferenceMicroJ,
    sensibleChangeJ:0, // all reference endpoints, no inferred mixed Cp
    intermediateBinaryExcessJ:planBinaryDissolutionReferenceBudget({
      kind:'pure-crystal-plus-pure-water',crystalNg:safe(crystal),solventWaterNg:r.solventWaterNg,
      crystalTemperatureMilliC:25000,waterTemperatureMilliC:25000,finalTemperatureMilliC:25000,
      pressurePa:100000}).excessEnthalpyJ,
    productMixedExcessJ:null,mixedSolutionHeatCapacityJPerK:null,mixedSolutionDensityKgPerM3:null,
    finiteHydrolysisHeatJ:null,finiteChainHeatJ:null,
    productionCompatible:false as const,executable:false as const});
}
