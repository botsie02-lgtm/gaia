/** Sprint 013: isolated biological accounting and competing-stage experiment.
 * No composite holding, authorization, new cursor, or transaction executor. */
import type { PhysicalInventory } from '../../inventory/index.js';
import type { PhysicalConsumption } from '../consumption/index.js';
import type { SolventTransport } from './solvent-transport.js';
import type { AqueousComposition } from '../../chemistry/compositional-reactions.js';
import { describeComposition } from '../../chemistry/compositional-reactions.js';
import { observeDigestiveBoundary } from './digestive-reaction-eligibility.js';
import type { DigestiveBoundaryInterval } from './digestive-reaction-eligibility.js';
import { planFineSolventSelection } from './fine-solvent-selection.js';
import type { FineSolventSelectionPolicy } from './fine-solvent-selection.js';
import { validateTransportNg, isLegacyGridMassNg, transportKgToNg } from './transport-mass.js';

/** Hypothetical, mutually exclusive partition, never a snapshot of holdings.
 * Lumen composition descriptors are Chemistry proposals, not physical records.
 * Absorbed compartment is pure water only. */
export interface DigestiveAccountingScenario {
  readonly bodyWaterNg:number;
  readonly pureDigestiveWaterNg:number;
  readonly pureAbsorbedWaterNg:number;
  readonly crystallineFoodNg:number;
  readonly lumen:readonly AqueousComposition[];
  readonly totalWaterCapacityNg:number;
  readonly combinedDigestiveCapacityNg:number;
  readonly crystallineFoodCapacityNg:number;
}
function sum(...values:number[]):number {
  return validateTransportNg(Number(values.reduce((a,b)=>a+BigInt(validateTransportNg(b)),0n)));
}
export function describeDigestiveAccounting(s:DigestiveAccountingScenario) {
  const body=validateTransportNg(s.bodyWaterNg),pure=validateTransportNg(s.pureDigestiveWaterNg),
    absorbed=validateTransportNg(s.pureAbsorbedWaterNg),crystal=validateTransportNg(s.crystallineFoodNg);
  if(!isLegacyGridMassNg(body)||!isLegacyGridMassNg(crystal))
    throw new RangeError('Legacy body and crystalline totals must remain grid aligned');
  if(!Array.isArray(s.lumen)) throw new RangeError('Expected lumen composition proposals');
  let embeddedWaterNg=0,soluteNg=0,lumenMassNg=0;
  for(const input of s.lumen) {
    const d=describeComposition(input),c=d.composition.componentsNg;
    embeddedWaterNg=sum(embeddedWaterNg,c['water-liquid']);
    soluteNg=sum(soluteNg,c['sucrose-aqueous'],c['glucose-aqueous'],c['fructose-aqueous']);
    lumenMassNg=sum(lumenMassNg,d.totalMassNg);
  }
  const retainedWaterNg=sum(body,pure,absorbed,embeddedWaterNg);
  const retainedFoodMatterNg=sum(crystal,soluteNg);
  const combinedDigestiveNg=sum(crystal,pure,lumenMassNg);
  const waterCap=validateTransportNg(s.totalWaterCapacityNg),
    digestiveCap=validateTransportNg(s.combinedDigestiveCapacityNg),
    foodCap=validateTransportNg(s.crystallineFoodCapacityNg);
  const blockers:string[]=[];
  if(retainedWaterNg>waterCap) blockers.push('aggregate-water-capacity');
  if(combinedDigestiveNg>digestiveCap) blockers.push('combined-digestive-capacity');
  if(crystal>foodCap) blockers.push('crystalline-food-capacity');
  return Object.freeze({kind:'hypothetical-digestive-accounting' as const,
    executable:false as const,embeddedWaterNg,soluteNg,lumenMassNg,retainedWaterNg,
    retainedFoodMatterNg,combinedDigestiveNg,
    waterHeadroomNg:Math.max(0,waterCap-retainedWaterNg),
    crystallineHeadroomNg:Math.max(0,foodCap-crystal),
    combinedHeadroomNg:Math.max(0,digestiveCap-combinedDigestiveNg),
    blockers:Object.freeze(blockers),metabolicEnergyCreditedJ:0 as const});
}

/** Compare existing surplus selection with strict pending-crystal retention.
 * No automatic choice or reservation. Both proposals use the actual paired
 * transport and consumption authority and the same fresh interval.
 * The strict policy is an experiment, not a physiological recommendation. */
export function comparePendingFoodRetention(inventory:PhysicalInventory,
  consumption:PhysicalConsumption,transport:SolventTransport,
  policy:FineSolventSelectionPolicy,interval:DigestiveBoundaryInterval) {
  const b=observeDigestiveBoundary(inventory,consumption,policy.provisioningPolicy.agentId,interval);
  const crystallineFoodNg=transportKgToNg(b.foodKg);
  const existing=planFineSolventSelection(inventory,consumption,transport,policy,interval);
  const retained=planFineSolventSelection(inventory,consumption,transport,{
    ...policy,minDigestiveReserveNg:Math.max(policy.minDigestiveReserveNg,
      crystallineFoodNg>0?b.water.digestiveNg:0)
  },interval);
  return Object.freeze({kind:'pending-food-retention-comparison' as const,
    crystallineFoodNg,existing,retained,foregoneTransferNg:existing.plannedNg-retained.plannedNg,
    metabolicEnergyCreditedJ:0 as const});
}
