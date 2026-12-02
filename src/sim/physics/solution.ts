/** Binary pure sucrose-water planning only. No physical inventory mutation. */
import { getSpecies } from '../chemistry/index.js';
import { getMaterial } from '../materials/index.js';
import { ENERGY_REFERENCE } from './energy-accounting.js';

export const SOLUTION_REFERENCE = Object.freeze({
  model: 'binary-sucrose-water-v1' as const,
  temperatureC: ENERGY_REFERENCE.temperatureC,
  pressurePa: ENERGY_REFERENCE.pressurePa,
  minTemperatureMilliC: 20000, maxTemperatureMilliC: 30000,
  // Direct dilute calorimetry, NOT a difference of registry formation values.
  diluteDissolutionJPerMol: 6140,
  maxDiluteSoluteToWaterRatio: 0.001,
  // g solute / kg water; table I, doi:10.1063/5.0153275.
  saturationTable: Object.freeze([Object.freeze([20000,2038] as const),
    Object.freeze([25000,2113] as const),Object.freeze([30000,2194] as const)]),
});
const NG_PER_KG=1e12;
const MAX=BigInt(Number.MAX_SAFE_INTEGER);
const REF=SOLUTION_REFERENCE.temperatureC;
const MIN_NORMAL=2**-1022;
type Feed = Readonly<{ materialId:'sucrose'|'water'; phase:'solid'|'liquid';
  massNg:number; temperatureMilliC:number }>;
export interface SolutionComposition {
  readonly solventWaterNg:number;
  readonly dissolvedSucroseNg:number;
  readonly temperatureMilliC:number;
  readonly pressurePa:number;
}
export interface DissolutionRequest {
  readonly mode:'mass-only'|'energy-budget';
  readonly pressurePa:number;
  readonly crystal:Feed;
  readonly solvent:Feed;
  readonly requestedDissolvedNg:number;
  readonly finalTemperatureMilliC:number;
}
function fields(value:object, allowed:readonly string[]):void {
  if(!value || typeof value!=='object' || Array.isArray(value) ||
      Object.keys(value).some(k=>!allowed.includes(k))) throw new TypeError('Unsupported solution fields');
}
function ng(n:number):bigint {
  if(!Number.isSafeInteger(n)||n<0) throw new RangeError('Mass must be nonnegative safe integer nanograms');
  return BigInt(n);
}
function safe(n:bigint):number {
  if(n<0n||n>MAX) throw new RangeError('Mass exceeds safe nanogram range');
  return Number(n);
}
function temp(t:number):number {
  if(!Number.isSafeInteger(t)||t<20000||t>30000) throw new RangeError('Unsupported solution temperature');
  return t/1000;
}
function pressure(p:number):void {
  if(p!==SOLUTION_REFERENCE.pressurePa) throw new RangeError('Unsupported solution pressure');
}
function finite(x:number):number {
  if(!Number.isFinite(x)||(x!==0&&Math.abs(x)<MIN_NORMAL)) throw new RangeError('Unresolved solution quantity');
  return x===0?0:x;
}
function product(a:number,b:number):number {
  const r=finite(a*b);
  if(a!==0&&b!==0&&r===0) throw new RangeError('Solution quantity underflow');
  return r;
}
function add(a:number,b:number):number {
  const r=finite(a+b);
  if(a!==0&&b!==0&&(r===a||r===b)) throw new RangeError('Solution quantity below resolution');
  return r;
}
function min(...values:bigint[]):bigint {return values.reduce((a,b)=>a<b?a:b);}
function feed(f:Feed,material:'sucrose'|'water',phase:'solid'|'liquid'):bigint {
  fields(f,['materialId','phase','massNg','temperatureMilliC']);
  if(f.materialId!==material||f.phase!==phase) throw new RangeError('Unsupported dissolution feed');
  temp(f.temperatureMilliC);return ng(f.massNg);
}
/** Exact rational interpolation of rounded mass-ratio data, not a phase diagram. */
function saturation(t:number): {numerator:bigint;denominator:bigint} {
  temp(t);
  const lo=t<=25000?20000:25000;
  const a=t<=25000?2038:2113, b=t<=25000?2113:2194;
  return {numerator:BigInt(a*5000+(b-a)*(t-lo)),denominator:5000000n};
}
export function saturationSucroseNg(waterNg:number,temperatureMilliC:number):number {
  const r=saturation(temperatureMilliC);
  return safe(ng(waterNg)*r.numerator/r.denominator);
}
/** Only a homogeneous, unsaturated or saturated pure binary liquid solution.
 * Aqueous sucrose is a solute identity, never a separate liquid sample. */
export function describeSucroseSolution(input:SolutionComposition) {
  fields(input,['solventWaterNg','dissolvedSucroseNg','temperatureMilliC','pressurePa']);
  pressure(input.pressurePa);
  const t=temp(input.temperatureMilliC), water=ng(input.solventWaterNg), sugar=ng(input.dissolvedSucroseNg);
  if(water===0n||sugar===0n) throw new RangeError('Solution requires positive water and solute');
  const r=saturation(input.temperatureMilliC);
  if(sugar*r.denominator>water*r.numerator) throw new RangeError('Supersaturation unsupported');
  const total=safe(water+sugar), massKg=total/NG_PER_KG;
  const w=Number(sugar)/total, brix=100*w;
  // Castro et al. 2019 A.4, pure solution, frozen at 25 C for sensible integration.
  // Anchor pure-water Cp to the existing GAIA catalog instead of 4186.8.
  const cp=finite(getMaterial('water').specificHeatJPerKgK-(29.7-4.61-0.075*REF)*brix);
  // Castro et al. A.8, approximate bulk density at actual temperature.
  const rho=finite((1000+brix*(200+brix)/54)*(1-0.036*(t-20)/(160-t)));
  const capacity=product(massKg,cp), volume=finite(massKg/rho);
  if(cp<=0||rho<=0||volume<=0||capacity<=0) throw new RangeError('Invalid solution property');
  const soluteMol=finite((Number(sugar)/NG_PER_KG)/getSpecies('sucrose-solid').molarMassKgPerMol);
  return Object.freeze({kind:'binary-sucrose-water' as const, phase:'solution' as const,
    solventSpeciesId:'water-liquid' as const, soluteSpeciesId:'sucrose-aqueous' as const,
    solventWaterNg:Number(water),dissolvedSucroseNg:Number(sugar),totalMassNg:total,
    temperatureMilliC:input.temperatureMilliC,pressurePa:input.pressurePa,
    soluteMassFraction:w, soluteToWaterMassRatio:Number(sugar)/Number(water),
    soluteMol,molalityMolPerKgWater:finite(soluteMol/(Number(water)/NG_PER_KG)),
    specificHeatJPerKgK:cp,heatCapacityJPerK:capacity,densityKgPerM3:rho,volumeM3:volume,
    sensibleEnthalpyJ:product(capacity,t-REF),
    saturationLimitNg:safe(water*r.numerator/r.denominator),
    atModeledSaturation:sugar===water*r.numerator/r.denominator,
    diluteEnergySupported:sugar*1000n<=water});
}

/** Planning a new solution from selected pure feeds, never from an existing
 * solution. All solvent is assigned to the solution when any sugar dissolves.
 * Undissolved crystal remains at its original temperature. No rate implied. */
export function planSucroseDissolution(request:DissolutionRequest) {
  fields(request,['mode','pressurePa','crystal','solvent','requestedDissolvedNg','finalTemperatureMilliC']);
  pressure(request.pressurePa);temp(request.finalTemperatureMilliC);
  if(request.mode!=='mass-only'&&request.mode!=='energy-budget') throw new RangeError('Unknown dissolution mode');
  const crystal=feed(request.crystal,'sucrose','solid'),water=feed(request.solvent,'water','liquid');
  const requested=ng(request.requestedDissolvedNg),before=safe(crystal+water);
  const limit=BigInt(saturationSucroseNg(Number(water),request.finalTemperatureMilliC));
  const dissolved=min(crystal,requested,limit);
  const remaining=safe(crystal-dissolved),freeWater=dissolved===0n?Number(water):0;
  const solution=dissolved===0n?null:describeSucroseSolution({
    solventWaterNg:Number(water),dissolvedSucroseNg:Number(dissolved),
    temperatureMilliC:request.finalTemperatureMilliC,pressurePa:request.pressurePa});
  const after=safe(BigInt(remaining)+BigInt(freeWater)+BigInt(solution?.totalMassNg??0));
  if(before!==after) throw new RangeError('Dissolution mass does not close');
  const cpSolid=getMaterial('sucrose').specificHeatJPerKgK,cpWater=getMaterial('water').specificHeatJPerKgK;
  // Only the transformed aliquot and allocated water enter the energy system;
  // the undissolved remainder has identical before/after state.
  let energy:null|Readonly<{referenceDissolutionJ:number;reactantSensibleJ:number;
    solutionSensibleJ:number;sensibleChangeJ:number;netHeatIntoSystemJ:number;
    convention:'local-direct-dissolution-reference';couplingSupported:false}>=null;
  if(request.mode==='energy-budget') {
    if(solution&&!solution.diluteEnergySupported) throw new RangeError('Dissolution enthalpy unsupported at this concentration');
    const referenceDissolutionJ=solution?product(solution.soluteMol,SOLUTION_REFERENCE.diluteDissolutionJPerMol):0;
    const reactantSensibleJ=solution?add(
      product(product(Number(dissolved)/NG_PER_KG,cpSolid),temp(request.crystal.temperatureMilliC)-REF),
      product(product(Number(water)/NG_PER_KG,cpWater),temp(request.solvent.temperatureMilliC)-REF)):0;
    const solutionSensibleJ=solution?.sensibleEnthalpyJ??0;
    const sensibleChangeJ=add(solutionSensibleJ,-reactantSensibleJ);
    const netHeatIntoSystemJ=add(referenceDissolutionJ,sensibleChangeJ);
    energy=Object.freeze({referenceDissolutionJ,reactantSensibleJ,solutionSensibleJ,
      sensibleChangeJ,netHeatIntoSystemJ,convention:'local-direct-dissolution-reference',couplingSupported:false});
  }
  return Object.freeze({model:SOLUTION_REFERENCE.model,mode:request.mode,pressurePa:request.pressurePa,
    requestedDissolvedNg:Number(requested),dissolvedNg:Number(dissolved),remainingCrystalNg:remaining,
    freeWaterNg:freeWater,remainingCrystalTemperatureMilliC:request.crystal.temperatureMilliC,
    freeWaterTemperatureMilliC:request.solvent.temperatureMilliC,
    saturationLimitNg:Number(limit),limitedByCrystal:requested>crystal,
    limitedBySolvent:limit<min(requested,crystal),noSolvent:water===0n,
    beforeMassNg:before,afterMassNg:after,solution,energy,
    energyStatus:energy?'conditional-local-budget' as const:
      solution&&!solution.diluteEnergySupported?'unsupported-concentration' as const:'not-requested' as const,
    executable:false as const});
}
