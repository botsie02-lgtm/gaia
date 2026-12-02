/** Pure, constant-pressure reference energy accounting. No inventory or store mutation. */
import { CHEMICAL_REFERENCE, getSpecies, planReaction } from '../chemistry/index.js';
import type { ReactionEquation, SpeciesAmount, ReactionQuantity } from '../chemistry/index.js';
import { getMaterial, validateSample } from '../materials/index.js';
import type { MaterialSample } from '../materials/index.js';

export const ENERGY_REFERENCE = Object.freeze({
  temperatureC: CHEMICAL_REFERENCE.temperatureK - 273.15,
  pressurePa: CHEMICAL_REFERENCE.pressurePa,
  convention: 'constant-pressure-standard-formation-enthalpy' as const,
});
const REF = ENERGY_REFERENCE.temperatureC;
const MIN_NORMAL = 2 ** -1022;
const MAX_TERMS = 256;
export type EnergyChannel = 'heat' | 'mechanical-work' | 'storage' | 'pressure-volume-work';
/** Flow is positive INTO the modeled system, negative out. Account balance is external. */
export interface EnergyAccount {
  readonly id: string;
  readonly channel: EnergyChannel;
  readonly authorization: 'supply' | 'receive' | 'both';
  readonly balanceJ: number;
  readonly capacityJ: number;
  readonly flowJ: number;
}
export interface ThermalParticipant {
  readonly id: string;
  readonly sample: MaterialSample;
  readonly finalTemperatureC: number;
}
export interface ReactionEnergyInput {
  readonly equation: ReactionEquation;
  readonly available: readonly SpeciesAmount[];
  readonly extentMol: number;
  readonly reactantTemperatureC: number;
  readonly productTemperatureC: number;
}
export interface EnergyRequest {
  readonly boundary: 'constant-pressure';
  readonly pressurePa: number;
  readonly reaction?: ReactionEnergyInput;
  readonly thermal: readonly ThermalParticipant[];
  readonly accounts: readonly EnergyAccount[];
  /** Optional explicitly modeled total system volume change at constant pressure.
   * Requires a matching finite pressure-volume-work account for nonzero work. */
  readonly volumeChangeM3?: number;
}

function fields(o: object, allowed: readonly string[]): void {
  if (!o || typeof o !== 'object' || Array.isArray(o) ||
      Object.keys(o).some(k => !allowed.includes(k))) throw new TypeError('Unsupported energy input field');
}
function number(n: number): number {
  if (!Number.isFinite(n) || (n !== 0 && Math.abs(n) < MIN_NORMAL))
    throw new RangeError('Nonfinite or subnormal energy quantity');
  return n === 0 ? 0 : n;
}
function positive(n: number): number {
  if (number(n) <= 0) throw new RangeError('Expected positive quantity');
  return n;
}
function nonnegative(n: number): number {
  if (number(n) < 0) throw new RangeError('Expected nonnegative quantity');
  return n;
}
function multiply(a: number, b: number): number {
  const c = number(a*b);
  if (a !== 0 && b !== 0 && c === 0) throw new RangeError('Energy underflow');
  return c;
}
function sum(a: number, b: number): number {
  const c = number(a+b);
  if (a !== 0 && b !== 0 && (c === a || c === b)) throw new RangeError('Energy term below resolution');
  return c;
}
function total(values: readonly number[]): number { return values.reduce(sum, 0); }
function near(a: number, b: number, scale: number): void {
  if (Math.abs(number(a-b)) > 64 * Number.EPSILON * scale)
    throw new RangeError('Energy budget does not close');
}
function array<T>(a: readonly T[]): void {
  if (!Array.isArray(a) || a.length > MAX_TERMS) throw new RangeError('Invalid or oversized energy list');
}
function id(value: string, seen: Set<string>): void {
  if (typeof value !== 'string' || !value.trim() || value !== value.trim() || seen.has(value))
    throw new RangeError('Invalid or duplicate energy identity');
  seen.add(value);
}
function temperature(t: number, min=20): number {
  if (!Number.isFinite(t) || t < min || t > 30) throw new RangeError('Temperature outside supported fixed-phase range');
  return t;
}
function materialCapacity(sample: MaterialSample): number {
  fields(sample,['materialId','phase','massKg','temperatureC']);
  validateSample(sample);
  temperature(sample.temperatureC);
  return positive(multiply(positive(sample.massKg), getMaterial(sample.materialId).specificHeatJPerKgK));
}
/** Only explicit matched species or reviewed near-reference gas data.
 * No aqueous solute Cp, solution Cp, arbitrary gas/solid substitution. */
function speciesCapacity(q: ReactionQuantity): number {
  switch(q.speciesId) {
    case 'water-liquid': return multiply(q.massKg,getMaterial('water').specificHeatJPerKgK);
    case 'sucrose-solid': return multiply(q.massKg,getMaterial('sucrose').specificHeatJPerKgK);
    // NIST WebBook Shomate Cp at 298.15 K, rounded J/(mol K); 25–30 C only.
    case 'carbon-dioxide': return multiply(q.amountMol,37.13);
    default: throw new RangeError('Missing species heat capacity');
  }
}
function speciesTemperature(q: ReactionQuantity,t: number): number {
  return temperature(t,q.speciesId === 'carbon-dioxide' ? 25 : 20);
}
function sensible(q: ReactionQuantity, t: number): number {
  speciesTemperature(q,t);
  return t === REF ? 0 : multiply(speciesCapacity(q), t-REF);
}
function reactionPlan(input: Omit<ReactionEnergyInput,'productTemperatureC'>) {
  const plan = planReaction(input.equation,input.available,positive(input.extentMol));
  if (plan.extentMol !== input.extentMol) throw new RangeError('Insufficient reaction extent');
  // Solid/aqueous conversion lacks a validated dissolution model.
  const ids = [...plan.consumed,...plan.produced].map(q=>q.speciesId);
  if (ids.includes('sucrose-solid') && ids.includes('sucrose-aqueous'))
    throw new RangeError('Unsupported dissolution model');
  return plan;
}
function boundary(request: {boundary: string;pressurePa: number}): void {
  if (request.boundary !== 'constant-pressure' || request.pressurePa !== ENERGY_REFERENCE.pressurePa)
    throw new RangeError('Only reference-pressure enthalpy budgets supported');
}
function sortId<T extends {id:string}>(a: T,b:T): number { return a.id<b.id?-1:a.id>b.id?1:0; }

export function planEnergyBudget(request: EnergyRequest) {
  fields(request,['boundary','pressurePa','reaction','thermal','accounts','volumeChangeM3']);
  boundary(request);
  array(request.thermal); array(request.accounts);
  if (!request.reaction && !request.thermal.length) throw new RangeError('No physical system');
  const seen = new Set<string>();
  const thermal = [...request.thermal].sort(sortId).map(p=>{
    fields(p,['id','sample','finalTemperatureC']); id(p.id,seen);
    const c = materialCapacity(p.sample);
    const t = temperature(p.finalTemperatureC);
    const before = multiply(c,p.sample.temperatureC-REF);
    const after = multiply(c,t-REF);
    const delta = multiply(c,t-p.sample.temperatureC);
    near(delta,number(after-before),Math.max(Math.abs(before),Math.abs(after),Math.abs(delta)));
    return Object.freeze({id:p.id,before:Object.freeze({materialId:p.sample.materialId,
      phase:p.sample.phase,massKg:p.sample.massKg,temperatureC:p.sample.temperatureC}),
      after:Object.freeze({materialId:p.sample.materialId,phase:p.sample.phase,massKg:p.sample.massKg,temperatureC:t}),
      heatCapacityJPerK:c,sensibleChangeJ:delta,beforeSensibleJ:before,afterSensibleJ:after});
  });
  const input = request.reaction;
  let chemistry: ReturnType<typeof reactionPlan> | null = null;
  let formationBeforeJ=0,formationAfterJ=0,reactantSensibleJ=0,productSensibleJ=0;
  if (input !== undefined) {
    fields(input,['equation','available','extentMol','reactantTemperatureC','productTemperatureC']);
    chemistry = reactionPlan(input);
    const hf = (q: ReactionQuantity)=>multiply(q.amountMol,getSpecies(q.speciesId).formationEnthalpyJPerMol);
    formationBeforeJ = total(chemistry.consumed.map(hf));
    formationAfterJ = total(chemistry.produced.map(hf));
    near(chemistry.chemicalEnthalpyChangeJ,number(formationAfterJ-formationBeforeJ),
      Math.max(Math.abs(formationBeforeJ),Math.abs(formationAfterJ)));
    reactantSensibleJ=total(chemistry.consumed.map(q=>sensible(q,input.reactantTemperatureC)));
    productSensibleJ=total(chemistry.produced.map(q=>sensible(q,input.productTemperatureC)));
  }
  const chemicalChangeJ = chemistry?.chemicalEnthalpyChangeJ ?? 0;
  const reactionSensibleChangeJ = number(productSensibleJ-reactantSensibleJ);
  const thermalChangeJ=total(thermal.map(p=>p.sensibleChangeJ));
  const sensibleChangeJ=sum(reactionSensibleChangeJ,thermalChangeJ);
  const enthalpyChangeJ=sum(chemicalChangeJ,sensibleChangeJ);
  const accounts = [...request.accounts].sort(sortId).map(a=>{
    fields(a,['id','channel','authorization','balanceJ','capacityJ','flowJ']); id(a.id,seen);
    if (!['heat','mechanical-work','storage','pressure-volume-work'].includes(a.channel) ||
        !['supply','receive','both'].includes(a.authorization)) throw new RangeError('Invalid energy authorization');
    const before=nonnegative(a.balanceJ), capacity=nonnegative(a.capacityJ), flow=number(a.flowJ);
    if (before>capacity || flow>before || (flow<0 && -flow>capacity-before) ||
        (flow>0 && a.authorization==='receive') || (flow<0 && a.authorization==='supply'))
      throw new RangeError('Insufficient authorized energy or destination capacity');
    const after=nonnegative(number(before-flow));
    if (after>capacity || (flow!==0 && (after===before ||
        Math.abs(number(before-after)-flow)/Math.abs(flow)>1e-9)))
      throw new RangeError('Account movement below numerical resolution');
    const realizedFlowJ=number(before-after);
    // Check the actual representable balance change against the requested flow.
    // Do not scale this tolerance to the potentially enormous account balance.
    near(realizedFlowJ,flow,Math.abs(flow));
    return Object.freeze({id:a.id,channel:a.channel,authorization:a.authorization,
      capacityJ:capacity,beforeJ:before,afterJ:after,flowJ:flow,realizedFlowJ});
  });
  const channel = (name: EnergyChannel)=>total(accounts.filter(a=>a.channel===name).map(a=>a.flowJ));
  const heatIntoSystemJ=channel('heat'), mechanicalWorkIntoSystemJ=channel('mechanical-work'),
    storageIntoSystemJ=channel('storage'), pvIntoSystemJ=channel('pressure-volume-work');
  const volume = request.volumeChangeM3;
  const pvWorkBySystemJ=volume===undefined?null:multiply(request.pressurePa,number(volume));
  if (volume===undefined && accounts.some(a=>a.channel==='pressure-volume-work'))
    throw new RangeError('PV work requires explicit volume model');
  if (pvWorkBySystemJ!==null) {
    const pvAccounts=accounts.filter(a=>a.channel==='pressure-volume-work');
    if (pvAccounts.length>1 || pvIntoSystemJ!==-pvWorkBySystemJ)
      throw new RangeError('PV work requires matching authorized account');
  }
  const nonPVFlows=accounts.filter(a=>a.channel!=='pressure-volume-work').map(a=>a.flowJ);
  const netIntoSystemJ=total(nonPVFlows);
  const inputEnergyJ=total(nonPVFlows.filter(x=>x>0));
  const outputEnergyJ=total(nonPVFlows.filter(x=>x<0).map(x=>-x));
  const scale=Math.max(Math.abs(chemicalChangeJ),Math.abs(reactionSensibleChangeJ),
    ...thermal.map(p=>Math.abs(p.sensibleChangeJ)),inputEnergyJ,outputEnergyJ);
  near(enthalpyChangeJ,netIntoSystemJ,scale);
  const realizedNonPVJ=total(accounts.filter(a=>a.channel!=='pressure-volume-work').map(a=>a.realizedFlowJ));
  near(enthalpyChangeJ,realizedNonPVJ,scale);
  const internalEnergyChangeJ=pvWorkBySystemJ===null?null:sum(enthalpyChangeJ,-pvWorkBySystemJ);
  if (internalEnergyChangeJ!==null) {
    near(internalEnergyChangeJ,sum(netIntoSystemJ,pvIntoSystemJ),Math.max(scale,Math.abs(pvIntoSystemJ)));
    near(internalEnergyChangeJ,total(accounts.map(a=>a.realizedFlowJ)),Math.max(scale,Math.abs(pvIntoSystemJ)));
  }
  return Object.freeze({reference:ENERGY_REFERENCE,chemistry,
    reactionTemperatures:input?Object.freeze({reactantC:input.reactantTemperatureC,productC:input.productTemperatureC}):null,
    thermal:Object.freeze(thermal),accounts:Object.freeze(accounts),
    formationBeforeJ,formationAfterJ,chemicalChangeJ,reactantSensibleJ,productSensibleJ,
    reactionSensibleChangeJ,thermalChangeJ,sensibleChangeJ,enthalpyChangeJ,
    inputEnergyJ,outputEnergyJ,heatIntoSystemJ,mechanicalWorkIntoSystemJ,storageIntoSystemJ,
    netIntoSystemJ,realizedNonPVJ,pvWorkBySystemJ,internalEnergyChangeJ,
    residualJ:number(enthalpyChangeJ-realizedNonPVJ)});
}

export interface AdiabaticRequest {
  readonly boundary: 'constant-pressure';
  readonly pressurePa: number;
  readonly reaction?: Omit<ReactionEnergyInput,'productTemperatureC'>;
  readonly thermal: readonly Omit<ThermalParticipant,'finalTemperatureC'>[];
}
/** Insulated, constant-pressure, no non-PV work, common final temperature.
 * This predicts a conditional endpoint, not kinetics or equilibrium chemistry. */
export function predictAdiabaticTemperature(request: AdiabaticRequest) {
  fields(request,['boundary','pressurePa','reaction','thermal']); boundary(request); array(request.thermal);
  let initialSensibleJ=0, chemicalChangeJ=0, finalCapacityJPerK=0;
  if (request.reaction) {
    fields(request.reaction,['equation','available','extentMol','reactantTemperatureC']);
    const r=reactionPlan(request.reaction);
    chemicalChangeJ=r.chemicalEnthalpyChangeJ;
    initialSensibleJ=total(r.consumed.map(q=>sensible(q,request.reaction!.reactantTemperatureC)));
    finalCapacityJPerK=total(r.produced.map(speciesCapacity));
  }
  const seen=new Set<string>();
  for(const p of [...request.thermal].sort(sortId)) {
    fields(p,['id','sample']);id(p.id,seen);
    const c=materialCapacity(p.sample);
    initialSensibleJ=sum(initialSensibleJ,multiply(c,p.sample.temperatureC-REF));
    finalCapacityJPerK=sum(finalCapacityJPerK,c);
  }
  const rise=number(sum(initialSensibleJ,-chemicalChangeJ)/positive(finalCapacityJPerK));
  const finalTemperatureC=temperature(number(REF+rise));
  if (rise!==0 && finalTemperatureC===REF) throw new RangeError('Temperature change below resolution');
  const budget=planEnergyBudget({boundary:request.boundary,pressurePa:request.pressurePa,
    ...(request.reaction?{reaction:{...request.reaction,productTemperatureC:finalTemperatureC}}:{}),
    thermal:request.thermal.map(p=>({...p,finalTemperatureC})),accounts:[]});
  return Object.freeze({finalTemperatureC,finalCapacityJPerK,budget});
}
