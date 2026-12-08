/** ICCC-0 biological safety experiment, never an action selector or executor. */
import { advanceBiology, createBiologyConfig } from './index.js';
import type { BiologyConfig } from './index.js';
import type { PhysicalInventory } from '../inventory/index.js';
import type { PhysicalConsumption } from './consumption/index.js';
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
  integer(b.agentId,1);integer(b.tick);
  if(integer(b.expectedRevision)!==inventory.revision)throw new RangeError('Stale investigation observation');
  // This accessor checks object identity even without a provisioning registration.
  // The isolated candidate deliberately requires registered provisioning so the
  // water budget is not inferred from abstract scores or unavailable matter.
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
  const carryFloor=turnover&&turnover.carryNumerator>0?976562500:0;
  // Bound possible next actual turnover conservatively in whole quanta;
  // future World must supply the actual tick loss and recheck, not debit this.
  if(bodyNg<Math.max(minimum,carryFloor))reasons.push('body-water-floor');
  if(!turnover)reasons.push('unavailable-turnover-registration');
  // A forecast of abstract need does not establish physical water loss or
  // metabolic energy. Require controller normal feasibility and actual
  // next-turnover checks before any future integration.
  return Object.freeze({kind:'isolated-investigation-headroom' as const,
    executable:false as const,eligibleForOptionalInvestigation:reasons.length===0,
    interruptInvestigation:reasons.length!==0,agentId:b.agentId,tick:b.tick,revision:inventory.revision,
    bodyNg,retainedWaterNg:water.totalNg,observed:state,projected,
    blockers:Object.freeze(reasons),metabolicEnergyCreditedJ:0 as const,physiologicalRelief:0 as const});
}
