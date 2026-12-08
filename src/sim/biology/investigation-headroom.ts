/** ICCC-0 biological safety experiment, never an action selector or executor. */
import { advanceBiology, createBiologyConfig, rankMotivations } from './index.js';
import type { BiologyConfig } from './index.js';
import type { PhysicalInventory } from '../inventory/index.js';
import type { PhysicalConsumption } from './consumption/index.js';
import { planTurnover } from './consumption/turnover.js';
import { createDigestiveSolventPolicy } from './metabolism/solvent-scheduling.js';
import type { DigestiveSolventPolicy } from './metabolism/solvent-scheduling.js';
import { CONSUMPTION_QUANTUM_NG as Q, MS_PER_HOUR } from './metabolism/compartments.js';
import { validateTransportNg, transportKgToNg } from './metabolism/transport-mass.js';

export interface InvestigationHeadroomPolicy {
  readonly version:1;
  readonly urgencyCeiling:number;
  readonly conditionFloor:number;
  readonly minimumBodyWaterNg:number;
  readonly maxDurationMs:number;
}
export interface InvestigationBoundary {
  readonly agentId:number;
  readonly tick:number;
  readonly expectedRevision:number;
  readonly durationMs:number;
  readonly startMs:number;
  readonly provisioningPolicy:DigestiveSolventPolicy;
  readonly actionKey:string;
  /** Trusted controller observations, NOT evidence derived from a curiosity score.
   * Unknown/missing flags fail closed. Re-evaluate on every selection boundary. */
  readonly optionalExplore:boolean;
  readonly survivalCommitment:boolean;
  readonly survivalOpportunity:boolean;
  readonly mandatoryRest:boolean;
  readonly deliveryPending:boolean;
  readonly normalActionFeasible:boolean;
  readonly normalEnergyBudgetSufficient:boolean;
}
// ICCC-0 negotiated engineering veto ceiling, not physiology or a default.
const MAX_URGENCY=.55;
function integer(n:number,min=0):number{
  if(!Number.isSafeInteger(n)||n<min)throw new RangeError('Invalid modeled investigation integer');
  return n;
}
function unit(n:number):number{
  if(!Number.isFinite(n)||n<0||n>1)throw new RangeError('Invalid engineering score threshold');
  return n;
}
/** Existing physiology is observed, not advanced. The worst modeled exertion
 * projection is a detached safety bound using the same Biology equations,
 * not a receipt, actual energetic estimate, or promise of safe survival. */
export function assessInvestigationHeadroom(inventory:PhysicalInventory,consumption:PhysicalConsumption,
  config:BiologyConfig,policy:InvestigationHeadroomPolicy,b:InvestigationBoundary) {
  if(policy.version!==1||unit(policy.urgencyCeiling)<=0||policy.urgencyCeiling>MAX_URGENCY||
    unit(policy.conditionFloor)<=0)throw new RangeError('Unsupported investigation policy');
  const minimum=validateTransportNg(policy.minimumBodyWaterNg,1);
  const max=integer(policy.maxDurationMs,1),duration=integer(b.durationMs,1);
  integer(b.agentId,1);integer(b.tick);const start=integer(b.startMs),end=integer(start+duration,1);
  if(integer(b.expectedRevision)!==inventory.revision)throw new RangeError('Stale investigation observation');
  // This accessor checks object identity even without a provisioning registration.
  // The isolated candidate deliberately requires registered provisioning so the
  // water budget is not inferred from abstract scores or unavailable matter.
  if(typeof b.actionKey!=='string'||!b.actionKey.trim())throw new RangeError('Missing action identity');
  const provisioning=createDigestiveSolventPolicy(b.provisioningPolicy);
  if(provisioning.agentId!==b.agentId)throw new RangeError('Foreign provisioning policy');
  const registration=consumption.getSolventProvisioning(b.agentId);
  consumption.assertSolventTransportRegistration(inventory,b.agentId,registration.digestiveCapacityNg,registration.absorbedCapacityNg);
  const body=consumption.getBody(b.agentId),state=body.physiology;
  const bodyNg=transportKgToNg(consumption.reservoirMassKg(b.agentId));
  const water=consumption.retainedWaterBalances(b.agentId);
  const turnover=consumption.findWaterTurnover(b.agentId);
  const rules=createBiologyConfig(config);
  const projected=advanceBiology(state,duration/1000,{kind:'exertion',status:'succeeded',intensity:1},rules);
  const reasons:string[]=[];
  if(b.optionalExplore!==true)reasons.push('not-optional-explore');
  if(b.survivalCommitment!==false)reasons.push('survival-commitment');
  if(b.survivalOpportunity!==false)reasons.push('survival-opportunity');
  if(b.mandatoryRest!==false)reasons.push('mandatory-rest');
  if(b.deliveryPending!==false)reasons.push('delivery');
  if(b.normalActionFeasible!==true)reasons.push('action-feasibility');
  if(b.normalEnergyBudgetSufficient!==true)reasons.push('normal-energy-budget');
  if(duration>max)reasons.push('duration-budget');
  // Raw need scores: never substitute weighted arbitration urgency.
  for(const need of ['hunger','thirst','fatigue'] as const){
    const ceiling=Math.min(policy.urgencyCeiling,rules[need].threshold);
    if(state[need]>=ceiling)reasons.push(need+'-priority');
    else if(projected[need]>=ceiling)reasons.push(need+'-projected-priority');
  }
  if(state.condition<=policy.conditionFloor||projected.condition<=policy.conditionFloor)reasons.push('condition-floor');
  let projectedBodyNg:number|null=null,projectedPostProvisioningBodyLowerNg:number|null=null,
    projectedProvisioningUpperNg:number|null=null;
  if(bodyNg<minimum)reasons.push('body-water-floor');
  if(!turnover)reasons.push('unavailable-turnover-registration');
  else if(turnover.throughMs!==start||registration.throughMs!==start)reasons.push('incomplete-physical-boundary');
  else {
    const loss=planTurnover(turnover,start,end,bodyNg/Q);
    projectedBodyNg=bodyNg-loss.movedQuanta*Q;
    const reserveQuanta=Math.max(provisioning.bodyReserveQuanta,loss.next.carryNumerator>0?1:0);
    const floor=Math.max(minimum,reserveQuanta*Q);
    if(projectedBodyNg<floor)reasons.push('projected-body-water-floor');
    // Same integer upper bounds as the actual scheduler, but before turnover
    // commits. Ignore fragmentation/selection cap: this can overestimate
    // movement, never overestimate remaining body water under this policy.
    const foodQuanta=integer(consumption.digestiveMassKg(b.agentId)*1024);
    const targetRaw=BigInt(foodQuanta)*BigInt(Q)*BigInt(provisioning.solventToFoodPermille)/1000n;
    const cap=BigInt(Math.min(provisioning.maxTargetNg,registration.digestiveCapacityNg));
    const target=Number(targetRaw<cap?targetRaw:cap);
    const rate=BigInt(registration.rateNgPerHour)*BigInt(duration)/(BigInt(MS_PER_HOUR)*BigInt(Q));
    const upper=Math.min(Math.floor(Math.max(0,target-water.digestiveNg)/Q),
      Math.floor((registration.digestiveCapacityNg-water.digestiveNg)/Q),
      Math.max(0,projectedBodyNg/Q-reserveQuanta),Number(rate>BigInt(projectedBodyNg/Q)?BigInt(projectedBodyNg/Q):rate));
    projectedProvisioningUpperNg=upper*Q;
    projectedPostProvisioningBodyLowerNg=projectedBodyNg-projectedProvisioningUpperNg;
    if(projectedPostProvisioningBodyLowerNg<floor)reasons.push('projected-post-provisioning-body-floor');
  }
  // Projection is conditional on ordinary explore not changing retained food
  // or water and the actual controller using exactly this provisioning policy.
  return Object.freeze({kind:'isolated-investigation-headroom' as const,
    executable:false as const,eligibleForOptionalInvestigation:reasons.length===0,
    interruptInvestigation:reasons.length!==0,agentId:b.agentId,tick:b.tick,revision:inventory.revision,
    actionKey:b.actionKey,bodyNg,projectedBodyNg,projectedProvisioningUpperNg,projectedPostProvisioningBodyLowerNg,retainedWaterNg:water.totalNg,observed:state,projected,weightedMotivations:rankMotivations(state,rules),
    blockers:Object.freeze(reasons),metabolicEnergyCreditedJ:0 as const,physiologicalRelief:0 as const});
}

/** Trusted World-side current-selection reader; no stored token or alternate
 * source of physiology. The caller must read real normal action feasibility,
 * policy and config, not synthesize them from a previous assessment.
 * All calls synchronous; no live integration is supplied in this sprint. */
export interface CurrentInvestigationSelection {
  readonly boundary:InvestigationBoundary;
  readonly config:BiologyConfig;
  readonly policy:InvestigationHeadroomPolicy;
}
function structuralEqual(a:unknown,b:unknown):boolean{
  if(a===b)return true;
  if(!a||!b||typeof a!=='object'||typeof b!=='object'||Array.isArray(a)!==Array.isArray(b))return false;
  const x=a as Record<string,unknown>,y=b as Record<string,unknown>,keys=Object.keys(x);
  return keys.length===Object.keys(y).length&&keys.every(k=>Object.hasOwn(y,k)&&structuralEqual(x[k],y[k]));
}
export function assessFreshInvestigationHeadroom(inventory:PhysicalInventory,consumption:PhysicalConsumption,
  expected:Readonly<{agentId:number;tick:number;actionKey:string}>,readCurrent:()=>CurrentInvestigationSelection){
  const current=readCurrent(),b=current.boundary;
  if(b.agentId!==expected.agentId||b.tick!==expected.tick||b.actionKey!==expected.actionKey)
    throw new RangeError('Stale or foreign selection identity');
  // Detached current facts; catch in-place mutation during synchronous observation.
  const config=createBiologyConfig(current.config),policy=Object.freeze({...current.policy}),
    boundary=Object.freeze({...b,provisioningPolicy:createDigestiveSolventPolicy(b.provisioningPolicy)});
  const own=consumption.getBody(b.agentId),nutrition=consumption.getNutrition(b.agentId),
    turnover=consumption.findWaterTurnover(b.agentId),provisioning=consumption.getSolventProvisioning(b.agentId);
  const assessment=assessInvestigationHeadroom(inventory,consumption,config,policy,boundary);
  const latest=readCurrent();
  if(inventory.revision!==boundary.expectedRevision||consumption.getBody(b.agentId)!==own||
    consumption.getNutrition(b.agentId)!==nutrition||consumption.findWaterTurnover(b.agentId)!==turnover||
    consumption.getSolventProvisioning(b.agentId)!==provisioning||
    !structuralEqual(latest.boundary,boundary)||!structuralEqual(latest.config,config)||!structuralEqual(latest.policy,policy))
    throw new RangeError('Selection or own authority changed during assessment');
  return assessment;
}
