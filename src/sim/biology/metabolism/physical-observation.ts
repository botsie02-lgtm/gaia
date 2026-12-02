import type { PhysicalInventory } from '../../inventory/index.js';
import type { PhysicalConsumption } from '../consumption/index.js';
import { SUCROSE_FOOD_PROFILE } from '../nutrition/index.js';
import { compartmentOwnerId, gridMassKgToNg, safeInteger } from './compartments.js';
import type { SpeciesId } from '../../chemistry/index.js';
import type { MaterialId, MaterialPhase } from '../../materials/index.js';

export interface PhysicalCompartmentSample {
  readonly sampleId: number;
  readonly materialId: MaterialId;
  readonly phase: MaterialPhase;
  readonly speciesId: SpeciesId;
  readonly massKg: number;
  readonly massNg: number;
  readonly temperatureC: number;
}
export interface ExistingCompartmentObservation {
  readonly ownerId: string;
  readonly role: 'digestive-food' | 'body-water' | 'waste-water';
  readonly capacityNg: number | null;
  readonly totalMassNg: number;
  readonly samples: readonly PhysicalCompartmentSample[];
}
export interface PhysicalCompartmentBoundary {
  readonly kind: 'physical-observation';
  readonly agentId: number;
  readonly inventoryRevision: number;
  readonly biologicalProfileId: string;
  readonly compartments: readonly ExistingCompartmentObservation[];
}
/** Only current physical pure materials have these species mappings.
 * In particular aqueous solutes and gas endpoints have no material mapping. */
export function currentMaterialForSpecies(speciesId: SpeciesId):
  Readonly<{materialId: MaterialId; phase: MaterialPhase}> | null {
  if (speciesId === 'sucrose-solid') return Object.freeze({materialId: 'sucrose',phase: 'solid'});
  if (speciesId === 'water-liquid') return Object.freeze({materialId: 'water',phase: 'liquid'});
  return null;
}

/** Read actual adjacent holdings, never convert crystals to aqueous stock.
 * Caller supplies the paired live authority and inventory at a quiescent
 * boundary. A matching revision alone does not authenticate a world. */
export function observePhysicalCompartments(inventory: PhysicalInventory,
  consumption: PhysicalConsumption, agentId: number): PhysicalCompartmentBoundary {
  safeInteger(agentId,'agent ID',1);
  const state = consumption.snapshot();
  const revision = inventory.revision;
  if (state.inventoryRevision !== revision) throw new RangeError('Mismatched physical boundary revision');
  const body = consumption.getBody(agentId);
  const nutrition = consumption.getNutrition(agentId);
  if (nutrition.biologicalProfileId !== SUCROSE_FOOD_PROFILE.biologicalProfileId ||
      nutrition.digestiveOwnerId !== compartmentOwnerId(agentId,'digestive-food') ||
      body.reservoirOwnerId !== compartmentOwnerId(agentId,'body-water')) {
    throw new RangeError('Incompatible physical compartment registration');
  }
  const observe = (role: ExistingCompartmentObservation['role'],ownerId: string,
    speciesId: SpeciesId,capacityNg: number | null,authorityMassKg: number): ExistingCompartmentObservation => {
    const material = currentMaterialForSpecies(speciesId)!;
    let totalMassNg = 0;
    const samples = inventory.forOwner(ownerId).map(sample => {
      if (sample.ownerId !== ownerId || sample.materialId !== material.materialId || sample.phase !== material.phase ||
          inventory.get(sample.sampleId) !== sample) throw new RangeError('Incompatible physical sample');
      const massNg = gridMassKgToNg(sample.massKg);
      safeInteger(massNg,'positive physical mass',1);
      totalMassNg = safeInteger(totalMassNg + massNg,'compartment total');
      return Object.freeze({ sampleId: sample.sampleId, materialId: sample.materialId,
        phase: sample.phase, speciesId,massKg: sample.massKg,massNg,temperatureC: sample.temperatureC });
    });
    if (totalMassNg !== gridMassKgToNg(authorityMassKg) ||
        (capacityNg !== null && totalMassNg > capacityNg)) throw new RangeError('Mismatched compartment mass or capacity');
    return Object.freeze({ role,ownerId,capacityNg,totalMassNg,samples:Object.freeze(samples) });
  };
  const compartments = [
    observe('digestive-food',nutrition.digestiveOwnerId,'sucrose-solid',
      gridMassKgToNg(nutrition.capacityKg),consumption.digestiveMassKg(agentId)),
    observe('body-water',body.reservoirOwnerId,'water-liquid',
      gridMassKgToNg(body.config.capacityKg),consumption.reservoirMassKg(agentId)),
  ];
  const turnover = state.waterTurnover?.individuals.find(x => x.agentId === agentId);
  if (turnover) {
    if (!state.waterTurnover!.wasteOwners.includes(turnover.wasteOwnerId)) throw new RangeError('Unregistered waste owner');
    // Shared waste is observed as a whole owner, not attributed to this body.
    // Existing numerical cap is larger than this adapter's bounded ng range.
    compartments.push(observe('waste-water',turnover.wasteOwnerId,'water-liquid',
      null,consumption.wasteMassKg(turnover.wasteOwnerId)));
  }
  if (inventory.revision !== revision) throw new RangeError('Changed physical boundary revision');
  return Object.freeze({ kind:'physical-observation',agentId,inventoryRevision:revision,
    biologicalProfileId:nutrition.biologicalProfileId,compartments:Object.freeze(compartments) });
}
