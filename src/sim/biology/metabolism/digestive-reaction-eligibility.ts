/** Read-only biological screening of a single future binary formation batch.
 * No reaction request, reservation, energy grant or actual composite. */
import type { PhysicalInventory } from '../../inventory/index.js';
import type { PhysicalConsumption } from '../consumption/index.js';
import { SUCROSE_FOOD_PROFILE } from '../nutrition/index.js';
import { getSpecies } from '../../chemistry/index.js';
import { saturationSucroseNg, describeSucroseSolution } from '../../physics/solution.js';
import { planBinaryDissolutionReferenceBudget } from '../../physics/solution-thermochemistry.js';
import { CONSUMPTION_QUANTUM_NG, MS_PER_HOUR, record, safeInteger, compartmentOwnerId } from './compartments.js';
import { validateTransportNg, transportKgToNg, isLegacyGridMassNg, transportSplitKg } from './transport-mass.js';

export interface DigestiveBoundaryInterval {
  readonly startMs: number;
  readonly endMs: number;
  readonly expectedInventoryRevision: number;
}
export function observeDigestiveBoundary(inventory: PhysicalInventory, consumption: PhysicalConsumption,
  agentId: number, interval: DigestiveBoundaryInterval) {
  safeInteger(agentId,'agent ID',1);
  record(interval,'digestive interval');
  const startMs=safeInteger(interval.startMs,'interval start');
  const endMs=safeInteger(interval.endMs,'interval end',1);
  const revision=safeInteger(interval.expectedInventoryRevision,'inventory revision');
  if(endMs<=startMs || revision!==inventory.revision) throw new RangeError('Invalid interval or stale digestive revision');
  const registration=consumption.getSolventProvisioning(agentId);
  consumption.assertSolventTransportRegistration(inventory,agentId,registration.digestiveCapacityNg,registration.absorbedCapacityNg);
  const nutrition=consumption.getNutrition(agentId);
  if(nutrition.biologicalProfileId!==SUCROSE_FOOD_PROFILE.biologicalProfileId) throw new RangeError('Ineligible digestive profile');
  const turnover=consumption.findWaterTurnover(agentId);
  if(registration.throughMs!==endMs || (turnover && turnover.throughMs!==endMs))
    throw new RangeError('Turnover and provisioning must complete this interval first');
  return Object.freeze({registration,nutrition,water:consumption.retainedWaterBalances(agentId),
    foodKg:consumption.digestiveMassKg(agentId),pendingTurnoverCarry:turnover?.carryNumerator??0,
    interval:Object.freeze({startMs,endMs,expectedInventoryRevision:revision})});
}

export interface DigestiveFormationPolicy {
  readonly version: 1;
  readonly agentId: number;
  readonly maxCrystalNgPerHour: number;
  /** Proposed empty composite destination mass cap, NOT a registered owner. */
  readonly proposedProductCapacityNg: number;
  /** Combined existing crystal + digestive pure solvent + future composite cap. */
  readonly combinedDigestiveCapacityNg: number;
  readonly minBodyWaterNg: number;
  readonly minFreeDigestiveSolventNg: number;
  readonly minTemperatureMilliC: number;
  readonly maxTemperatureMilliC: number;
}
export interface DigestiveFormationSelection {
  readonly crystalSampleId: number;
  readonly solventSampleId: number;
  readonly crystalNg: number;
}
export function assessDigestiveFormation(inventory: PhysicalInventory, consumption: PhysicalConsumption,
  policy: DigestiveFormationPolicy, interval: DigestiveBoundaryInterval, selection: DigestiveFormationSelection) {
  record(policy,'formation policy'); record(selection,'formation selection');
  if(policy.version!==1) throw new RangeError('Unsupported formation policy');
  const {agentId}=policy;
  const rate=validateTransportNg(policy.maxCrystalNgPerHour);
  const productCap=validateTransportNg(policy.proposedProductCapacityNg);
  const combinedCap=validateTransportNg(policy.combinedDigestiveCapacityNg);
  const bodyReserve=validateTransportNg(policy.minBodyWaterNg);
  const freeSolvent=validateTransportNg(policy.minFreeDigestiveSolventNg);
  const minT=safeInteger(policy.minTemperatureMilliC,'minimum temperature');
  const maxT=safeInteger(policy.maxTemperatureMilliC,'maximum temperature');
  if(minT>maxT||minT<20000||maxT>30000) throw new RangeError('Unsupported scenario temperature window');
  const boundary=observeDigestiveBoundary(inventory,consumption,agentId,interval);
  const foodNg=transportKgToNg(boundary.foodKg);
  const combinedNg=foodNg+boundary.water.digestiveNg;
  const reasons:string[]=[];
  if(combinedNg>combinedCap) reasons.push('combined-digestive-capacity');
  if(boundary.water.bodyNg<bodyReserve) reasons.push('body-water-reserve');
  const crystalId=safeInteger(selection.crystalSampleId,'crystal ID',1);
  const solventId=safeInteger(selection.solventSampleId,'solvent ID',1);
  const crystalNg=validateTransportNg(selection.crystalNg,1);
  if(!isLegacyGridMassNg(crystalNg)) throw new RangeError('Selected crystal must preserve legacy grid');
  const crystal=inventory.get(crystalId),solvent=inventory.get(solventId);
  if(crystalId===solventId || !crystal || crystal.ownerId!==boundary.nutrition.digestiveOwnerId ||
      crystal.materialId!=='sucrose'||crystal.phase!=='solid' ||
      !solvent || solvent.ownerId!==compartmentOwnerId(agentId,'digestive-solvent') ||
      solvent.materialId!=='water'||solvent.phase!=='liquid')
    throw new RangeError('Unauthorized digestive sample selection');
  const availableCrystalNg=transportKgToNg(crystal.massKg);
  const waterNg=transportKgToNg(solvent.massKg);
  if(crystalNg>availableCrystalNg) reasons.push('insufficient-crystal');
  else if(crystalNg<availableCrystalNg) transportSplitKg(crystal.massKg,crystalNg);
  if(boundary.water.digestiveNg-waterNg<freeSolvent) reasons.push('free-solvent-reserve');
  if(crystalNg+waterNg>productCap) reasons.push('proposed-product-capacity');
  if(BigInt(crystalNg)*BigInt(MS_PER_HOUR)>BigInt(rate)*BigInt(interval.endMs-interval.startMs))
    reasons.push('formation-rate');
  const tc=crystal.temperatureC*1000,tw=solvent.temperatureC*1000;
  if(!Number.isInteger(tc)||!Number.isInteger(tw)||tc<minT||tc>maxT||tw<minT||tw>maxT||25000<minT||25000>maxT)
    reasons.push('scenario-temperature');
  if(tc!==25000||tw!==25000) reasons.push('candidate-endpoint-temperature');
  const saturationLimitNg=saturationSucroseNg(waterNg,25000);
  if(crystalNg>saturationLimitNg) reasons.push('saturation');
  // Exact domain screening from merged species registry, not a new model.
  const molarMass=BigInt(getSpecies('sucrose-solid').molarMassMgPerMol);
  const inReferenceDomain=BigInt(crystalNg)*1000000n<=2n*molarMass*BigInt(waterNg);
  if(!inReferenceDomain) reasons.push('candidate-reference-domain');
  const budget=tc===25000&&tw===25000&&inReferenceDomain&&crystalNg<=saturationLimitNg
    ?planBinaryDissolutionReferenceBudget({kind:'pure-crystal-plus-pure-water',crystalNg,solventWaterNg:waterNg,
      crystalTemperatureMilliC:25000,waterTemperatureMilliC:25000,finalTemperatureMilliC:25000,pressurePa:100000})
    :null;
  const properties=budget?describeSucroseSolution({solventWaterNg:waterNg,dissolvedSucroseNg:crystalNg,
    temperatureMilliC:25000,pressurePa:100000}):null;
  const conditionallyEligible=reasons.length===0;
  // There is deliberately no biological composite/heat authority. Even a
  // favorable reference estimate is not permission to mutate inventory.
  reasons.push('no-authorized-heat-settlement','no-biological-composite-executor');
  return Object.freeze({kind:'digestive-formation-assessment' as const,executable:false as const,
    conditionallyEligible,agentId,interval:boundary.interval,water:boundary.water,foodNg,combinedNg,
    crystalSampleId:crystalId,solventSampleId:solventId,crystalNg,waterNg,
    saturationLimitNg,crystalRemainingNg:crystalNg<=availableCrystalNg?availableCrystalNg-crystalNg:null,
    projectedCompositeNg:crystalNg+waterNg,conditionalBudget:budget,conditionalProperties:properties,
    authorizedHeatJ:null,metabolicEnergyCreditedJ:0 as const,blockers:Object.freeze(reasons)});
}
