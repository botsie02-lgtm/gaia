import { getSpecies } from '../../chemistry/index.js';
import type { SpeciesId } from '../../chemistry/index.js';

/** Exact proposed accounting units, not a change to the inventory grid. */
export const NG_PER_KG = 1_000_000_000_000;
export const CONSUMPTION_QUANTUM_NG = 976_562_500;
export const MICROMOLES_PER_MOL = 1_000_000;
export const MS_PER_HOUR = 3_600_000;

export const COMPARTMENT_SPECIES = Object.freeze({
  'digestive-food': Object.freeze(['sucrose-solid'] as const),
  'body-water': Object.freeze(['water-liquid'] as const),
  'digestive-solvent': Object.freeze(['water-liquid'] as const),
  'digestive-lumen': Object.freeze(['sucrose-aqueous', 'glucose-aqueous', 'fructose-aqueous'] as const),
  'absorbed-nutrients': Object.freeze(['water-liquid', 'glucose-aqueous', 'fructose-aqueous'] as const),
  'oxygen-supply': Object.freeze(['oxygen'] as const),
  'metabolic-water': Object.freeze(['water-liquid'] as const),
  'metabolic-carbon-dioxide': Object.freeze(['carbon-dioxide'] as const),
  'water-output': Object.freeze(['water-liquid'] as const),
  'carbon-dioxide-output': Object.freeze(['carbon-dioxide'] as const),
});
export type CompartmentRole = keyof typeof COMPARTMENT_SPECIES;
export const COMPARTMENT_ROLES = Object.freeze(Object.keys(COMPARTMENT_SPECIES) as CompartmentRole[]);
export interface CompartmentRegistration {
  readonly role: CompartmentRole;
  readonly capacityNg: number;
}
export interface CompartmentDefinition extends CompartmentRegistration {
  readonly ownerId: string;
}
export interface SpeciesMass {
  readonly speciesId: SpeciesId;
  readonly massNg: number;
}
export interface CompartmentObservation {
  readonly ownerId: string;
  readonly contents: readonly SpeciesMass[];
}
/** Only an explicit hypothetical input for the future reaction executor.
 * Never a physical inventory, persistent matter ledger or committed receipt. */
export interface HypotheticalBoundary {
  readonly kind: 'hypothetical';
  readonly agentId: number;
  readonly inventoryRevision: number;
  readonly compartments: readonly CompartmentObservation[];
}

export function safeInteger(n: number, label: string, min = 0): number {
  if (!Number.isSafeInteger(n) || n < min) throw new RangeError('Invalid ' + label);
  return n === 0 ? 0 : n;
}
export function record(value: unknown, label: string): void {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) throw new TypeError('Invalid ' + label);
}
export function compartmentOwnerId(agentId: number, role: CompartmentRole): string {
  safeInteger(agentId, 'agent ID', 1);
  if (!Object.hasOwn(COMPARTMENT_SPECIES, role)) throw new RangeError('Unknown compartment role');
  return role === 'digestive-food' || role === 'body-water'
    ? role + ':' + agentId : 'metabolism-' + role + ':' + agentId;
}
export function legacyRole(role: CompartmentRole): boolean {
  return role === 'body-water' || role === 'digestive-food';
}
export function gridMassKgToNg(massKg: number): number {
  const quanta = safeInteger(massKg * 1024, 'consumption grid mass');
  if (typeof massKg !== 'number') throw new TypeError('Invalid mass kg');
  const ng = BigInt(quanta) * BigInt(CONSUMPTION_QUANTUM_NG);
  if (ng > BigInt(Number.MAX_SAFE_INTEGER)) throw new RangeError('Mass exceeds nanogram resolution');
  return Number(ng);
}
export function reactionMassNg(species: SpeciesId, micromoles: number): number {
  const n = BigInt(safeInteger(micromoles, 'micromoles')) * BigInt(getSpecies(species).molarMassMgPerMol);
  if (n > BigInt(Number.MAX_SAFE_INTEGER)) throw new RangeError('Reaction mass exceeds nanogram resolution');
  return Number(n);
}
export function copyCompartment(agentId: number, item: CompartmentRegistration): CompartmentDefinition {
  record(item, 'compartment registration');
  const ownerId = compartmentOwnerId(agentId, item.role);
  const capacityNg = safeInteger(item.capacityNg, 'compartment capacity');
  if (legacyRole(item.role) && capacityNg % CONSUMPTION_QUANTUM_NG !== 0) {
    throw new RangeError('Legacy compartment capacity must be on consumption grid');
  }
  return Object.freeze({ role: item.role, ownerId, capacityNg });
}

/** Canonical, bounded transient read model. Each explicitly registered owner
 * must be present, even when empty. Unknown/missing owners fail closed. */
export function copyBoundary(agentId: number, definitions: readonly CompartmentDefinition[],
  boundary: HypotheticalBoundary): HypotheticalBoundary {
  record(boundary, 'hypothetical boundary');
  if (boundary.kind !== 'hypothetical' || boundary.agentId !== agentId ||
      !Array.isArray(boundary.compartments) || boundary.compartments.length !== definitions.length) {
    throw new RangeError('Incompatible hypothetical boundary');
  }
  const revision = safeInteger(boundary.inventoryRevision, 'inventory revision');
  const seen = new Set<string>();
  for (const entry of boundary.compartments as readonly CompartmentObservation[]) {
    record(entry, 'compartment observation');
    if (seen.has(entry.ownerId) || !definitions.some(d => d.ownerId === entry.ownerId)) {
      throw new RangeError('Duplicate or unregistered compartment observation');
    }
    seen.add(entry.ownerId);
  }
  const compartments = definitions.map(d => {
    const entry = boundary.compartments.find(c => c.ownerId === d.ownerId)!;
    if (!Array.isArray(entry.contents) || entry.contents.length > COMPARTMENT_SPECIES[d.role].length) {
      throw new RangeError('Invalid compartment contents');
    }
    const contents: SpeciesMass[] = [];
    const species = new Set<SpeciesId>();
    let remaining = d.capacityNg;
    for (const item of entry.contents as readonly SpeciesMass[]) {
      record(item, 'species mass');
      if (!(COMPARTMENT_SPECIES[d.role] as readonly SpeciesId[]).includes(item.speciesId) || species.has(item.speciesId)) {
        throw new RangeError('Ineligible or duplicate compartment species');
      }
      species.add(item.speciesId);
      const massNg = safeInteger(item.massNg, 'species mass', 1);
      if (legacyRole(d.role) && massNg % CONSUMPTION_QUANTUM_NG !== 0) {
        throw new RangeError('Legacy compartment mass must be on consumption grid');
      }
      if (massNg > remaining) throw new RangeError('Compartment exceeds capacity');
      remaining -= massNg;
      contents.push(Object.freeze({ speciesId: item.speciesId, massNg }));
    }
    contents.sort((a,b) => a.speciesId < b.speciesId ? -1 : a.speciesId > b.speciesId ? 1 : 0);
    return Object.freeze({ ownerId: d.ownerId, contents: Object.freeze(contents) });
  });
  return Object.freeze({ kind: 'hypothetical', agentId, inventoryRevision: revision,
    compartments: Object.freeze(compartments) });
}
