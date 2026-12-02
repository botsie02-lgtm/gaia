/** Read-only selection of surplus PURE water, never nutrient absorption. */
import type { PhysicalInventory } from '../../inventory/index.js';
import type { PhysicalConsumption } from '../consumption/index.js';
import type { SolventTransport, SolventSelection, SolventTransportRequest } from './solvent-transport.js';
import { MAX_TRANSPORT_SELECTIONS } from './solvent-transport.js';
import { observeDigestiveBoundary } from './digestive-reaction-eligibility.js';
import type { DigestiveBoundaryInterval } from './digestive-reaction-eligibility.js';
import { createDigestiveSolventPolicy } from './solvent-scheduling.js';
import type { DigestiveSolventPolicy } from './solvent-scheduling.js';
import { CONSUMPTION_QUANTUM_NG, MS_PER_HOUR, compartmentOwnerId, record, safeInteger } from './compartments.js';
import { validateTransportNg, transportKgToNg, transportSplitKg } from './transport-mass.js';

export interface FineSolventSelectionPolicy {
  readonly version: 1;
  /** Same food-linked target as provisioning, not a competing demand. */
  readonly provisioningPolicy: DigestiveSolventPolicy;
  readonly minDigestiveReserveNg: number;
  readonly minBodyWaterNg: number;
  readonly absorbedTargetNg: number;
  readonly maxSelections: number;
  readonly minTemperatureMilliC: number;
  readonly maxTemperatureMilliC: number;
}

export function planFineSolventSelection(inventory: PhysicalInventory, consumption: PhysicalConsumption,
  transport: SolventTransport, policy: FineSolventSelectionPolicy, interval: DigestiveBoundaryInterval) {
  record(policy,'fine solvent selection policy');
  if(policy.version!==1) throw new RangeError('Unsupported fine selection policy');
  const provisioning=createDigestiveSolventPolicy(policy.provisioningPolicy);
  const agentId=provisioning.agentId;
  const reserve=validateTransportNg(policy.minDigestiveReserveNg);
  const bodyReserve=validateTransportNg(policy.minBodyWaterNg);
  const target=validateTransportNg(policy.absorbedTargetNg);
  const maxSelections=safeInteger(policy.maxSelections,'selection budget',1);
  const minT=safeInteger(policy.minTemperatureMilliC,'minimum temperature');
  const maxT=safeInteger(policy.maxTemperatureMilliC,'maximum temperature');
  if(maxSelections>MAX_TRANSPORT_SELECTIONS||minT>maxT||minT<20000||maxT>30000)
    throw new RangeError('Unsupported selection budget or temperature');
  const b=observeDigestiveBoundary(inventory,consumption,agentId,interval);
  transport.assertPairedInventory(inventory);
  const snapshot=transport.snapshot();
  if(snapshot.config.agentId!==agentId||snapshot.inventoryRevision!==interval.expectedInventoryRevision||
      snapshot.throughMs!==interval.startMs) throw new RangeError('Incompatible transport identity or interval');
  const permission=snapshot.config.permissions.find(p=>p.from==='digestive-solvent'&&p.to==='absorbed-nutrients');
  if(!permission) throw new RangeError('Unregistered transport permission');
  const srcCap=snapshot.config.compartments.find(c=>c.role==='digestive-solvent')!.capacityNg;
  const dstCap=snapshot.config.compartments.find(c=>c.role==='absorbed-nutrients')!.capacityNg;
  consumption.assertSolventTransportRegistration(inventory,agentId,srcCap,dstCap);
  const raw=BigInt(safeInteger(b.foodKg*1024,'food quanta'))*BigInt(CONSUMPTION_QUANTUM_NG)*
    BigInt(provisioning.solventToFoodPermille)/1000n;
  const targetCap=BigInt(Math.min(srcCap,provisioning.maxTargetNg));
  const digestiveReserveNg=Math.max(reserve,Number(raw<targetCap?raw:targetCap));
  const surplus=Math.max(0,b.water.digestiveNg-digestiveReserveNg);
  const destination=Math.max(0,Math.min(target,dstCap)-b.water.absorbedNg);
  const budget=BigInt(permission.rateNgPerHour)*BigInt(interval.endMs-interval.startMs)/BigInt(MS_PER_HOUR);
  const rate=Number(budget<BigInt(srcCap)?budget:BigInt(srcCap));
  const effectiveBodyReserve=Math.max(bodyReserve,provisioning.bodyReserveQuanta*CONSUMPTION_QUANTUM_NG,
    b.pendingTurnoverCarry>0?CONSUMPTION_QUANTUM_NG:0);
  const hydrationOk=b.water.bodyNg>=effectiveBodyReserve;
  const desired=hydrationOk?Math.min(surplus,destination,rate):0;
  let remaining=desired;
  const reasons:string[]=[];
  if(!hydrationOk) reasons.push('body-water-reserve');
  if(surplus===0) reasons.push('digestive-reserve');
  if(destination===0) reasons.push('absorbed-target-or-capacity');
  if(rate===0) reasons.push('rate-budget');
  const selections:SolventSelection[]=[];
  const owner=compartmentOwnerId(agentId,'digestive-solvent');
  for(const sample of inventory.forOwner(owner)) {
    if(remaining===0) break;
    if(selections.length===maxSelections){reasons.push('selection-budget');break;}
    if(sample.ownerId!==owner||sample.materialId!=='water'||sample.phase!=='liquid'||
      inventory.get(sample.sampleId)!==sample) throw new RangeError('Incompatible solvent sample');
    const t=sample.temperatureC*1000;
    // Stable prefix, never search for a more favorable sample after a block.
    if(!Number.isInteger(t)||t<minT||t>maxT){reasons.push('sample-temperature');break;}
    const available=transportKgToNg(sample.massKg),take=Math.min(remaining,available);
    if(take<available){
      try{transportSplitKg(sample.massKg,take);}
      catch(e){if(!(e instanceof RangeError))throw e;reasons.push('unrepresentable-split');break;}
    }
    selections.push(Object.freeze({sampleId:sample.sampleId,massNg:take}));
    remaining-=take;
  }
  const request:SolventTransportRequest=Object.freeze({kind:'solvent-transport',agentId,from:'digestive-solvent',
    to:'absorbed-nutrients',startMs:interval.startMs,endMs:interval.endMs,
    expectedInventoryRevision:interval.expectedInventoryRevision,selections:Object.freeze(selections)});
  return Object.freeze({kind:'fine-solvent-selection-proposal' as const,water:b.water,
    digestiveReserveNg,effectiveBodyReserveNg:effectiveBodyReserve,desiredNg:desired,
    plannedNg:desired-remaining,blockers:Object.freeze(reasons),request});
}
