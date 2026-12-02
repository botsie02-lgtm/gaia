import { getSpecies, planReaction, SUCROSE_HYDROLYSIS, GLUCOSE_OXIDATION, FRUCTOSE_OXIDATION } from '../../chemistry/index.js';
import type { BalancedReaction, ReactionResult, SpeciesId } from '../../chemistry/index.js';
import { SUCROSE_FOOD_PROFILE } from '../nutrition/index.js';
import { COMPARTMENT_ROLES, CONSUMPTION_QUANTUM_NG, MICROMOLES_PER_MOL, MS_PER_HOUR,
  copyBoundary, copyCompartment, record, safeInteger } from './compartments.js';
import type { CompartmentDefinition, CompartmentRegistration, CompartmentRole,
  HypotheticalBoundary, SpeciesMass, CompartmentObservation } from './compartments.js';
export * from './compartments.js';

export const METABOLIC_STAGES = Object.freeze([
  'dissolve', 'supply-digestive-solvent', 'supply-absorption-solvent', 'hydrolysis',
  'absorb-glucose', 'absorb-fructose', 'oxidize-glucose', 'oxidize-fructose',
  'remove-water', 'remove-carbon-dioxide',
] as const);
export type MetabolicStage = typeof METABOLIC_STAGES[number];
export type RateUnit = 'micromoles-extent' | 'nanograms' | 'consumption-quanta' | 'unsupported';
export function stageRateUnit(stage: MetabolicStage): RateUnit {
  if (!METABOLIC_STAGES.includes(stage)) throw new RangeError('Unknown metabolic stage');
  if (stage === 'dissolve') return 'unsupported';
  if (stage === 'hydrolysis' || stage === 'oxidize-glucose' || stage === 'oxidize-fructose') return 'micromoles-extent';
  if (stage === 'supply-digestive-solvent' || stage === 'supply-absorption-solvent') return 'consumption-quanta';
  return 'nanograms';
}
export interface StagePermission {
  readonly stage: MetabolicStage;
  /** Explicit upper processing rate per modeled hour, in stageRateUnit(stage). */
  readonly unitsPerHour: number;
}
export interface MetabolismConfig {
  readonly agentId: number;
  readonly biologicalProfileId: string;
  readonly compartments: readonly CompartmentRegistration[];
  readonly permissions: readonly StagePermission[];
  /** Provisional minimum retained solvent per aqueous compartment, not a solubility model. */
  readonly minimumSolventNg: number;
}
interface CanonicalConfig extends MetabolismConfig {
  readonly compartments: readonly CompartmentDefinition[];
}
/** Bounded caller-owned planning cursor, NOT a matter or physiology store.
 * Only the selected stage accrues a fractional budget. Switching discards it. */
export interface MetabolismState {
  readonly version: 1;
  readonly config: CanonicalConfig;
  readonly throughMs: number;
  readonly lastObservedRevision: number;
  readonly carryStage: MetabolicStage | null;
  readonly carryNumerator: number;
}
export interface MetabolicInterval {
  readonly startMs: number;
  readonly endMs: number;
  readonly expectedInventoryRevision: number;
  readonly stage: MetabolicStage;
}
export interface ProposedMassChange {
  readonly ownerId: string;
  readonly speciesId: SpeciesId;
  readonly deltaNg: number;
}
export interface MetabolicPlan {
  readonly kind: 'metabolic-proposal';
  readonly agentId: number;
  readonly inventoryRevision: number;
  readonly startMs: number;
  readonly endMs: number;
  readonly stage: MetabolicStage;
  readonly rateUnit: RateUnit;
  readonly plannedUnits: number;
  readonly limitingFactors: readonly string[];
  readonly changes: readonly ProposedMassChange[];
  /** Temporary hypothetical projection, never a save or an inventory transaction. */
  readonly projectedCompartments: readonly CompartmentObservation[];
  readonly reaction: ReactionResult | null;
  readonly referenceEnergyReleaseJ: number;
  readonly referenceEnergyRequiredJ: number;
  readonly metabolicEnergyCreditedJ: 0;
  readonly nextState: MetabolismState;
}

function copyConfig(config: MetabolismConfig): CanonicalConfig {
  record(config, 'metabolism config');
  const agentId = safeInteger(config.agentId, 'agent ID', 1);
  if (config.biologicalProfileId !== SUCROSE_FOOD_PROFILE.biologicalProfileId) {
    throw new RangeError('Ineligible biological profile');
  }
  const minimumSolventNg = safeInteger(config.minimumSolventNg, 'minimum solvent', 1);
  if (!Array.isArray(config.compartments) || config.compartments.length > COMPARTMENT_ROLES.length ||
      !Array.isArray(config.permissions) || config.permissions.length > METABOLIC_STAGES.length) {
    throw new RangeError('Invalid compartment or permission registry');
  }
  const definitions = config.compartments.map(c => copyCompartment(agentId, c));
  const roles = new Set(definitions.map(d => d.role));
  if (roles.size !== definitions.length || !roles.has('body-water') || !roles.has('digestive-food')) {
    throw new RangeError('Duplicate compartment or missing existing body compartment');
  }
  const permissions: StagePermission[] = [];
  for (const p of config.permissions as readonly StagePermission[]) {
    record(p, 'stage permission');
    const unit = stageRateUnit(p.stage);
    const unitsPerHour = safeInteger(p.unitsPerHour, 'stage rate');
    if (unit === 'unsupported' && unitsPerHour !== 0) throw new RangeError('Dissolution is unsupported');
    if (permissions.some(x => x.stage === p.stage)) throw new RangeError('Duplicate stage permission');
    permissions.push(Object.freeze({ stage: p.stage, unitsPerHour }));
  }
  return Object.freeze({ agentId, biologicalProfileId: config.biologicalProfileId, minimumSolventNg,
    compartments: Object.freeze(definitions.sort((a,b) => COMPARTMENT_ROLES.indexOf(a.role) - COMPARTMENT_ROLES.indexOf(b.role))),
    permissions: Object.freeze(permissions.sort((a,b) => METABOLIC_STAGES.indexOf(a.stage) - METABOLIC_STAGES.indexOf(b.stage))) });
}
export function createMetabolismState(config: MetabolismConfig, inventoryRevision: number): MetabolismState {
  return Object.freeze({ version: 1, config: copyConfig(config), throughMs: 0,
    lastObservedRevision: safeInteger(inventoryRevision, 'inventory revision'), carryStage: null, carryNumerator: 0 });
}
export function restoreMetabolismState(state: MetabolismState): MetabolismState {
  record(state, 'metabolism state');
  if (state.version !== 1) throw new RangeError('Unsupported metabolism state version');
  const config = copyConfig(state.config);
  // Validate persisted derived identities rather than silently repair them.
  if (state.config.compartments.some(c => config.compartments.find(d => d.role === c.role)?.ownerId !== c.ownerId)) {
    throw new RangeError('Invalid persisted compartment owner');
  }
  const throughMs = safeInteger(state.throughMs, 'through time');
  const lastObservedRevision = safeInteger(state.lastObservedRevision, 'inventory revision');
  const carryNumerator = safeInteger(state.carryNumerator, 'fractional carry');
  const carryStage = state.carryStage;
  if (carryNumerator >= MS_PER_HOUR ||
      (carryNumerator === 0 && carryStage !== null) ||
      (carryNumerator > 0 && (throughMs === 0 || !config.permissions.some(p => p.stage === carryStage && p.unitsPerHour > 0)))) {
    throw new RangeError('Invalid metabolic carry');
  }
  return Object.freeze({ version: 1, config, throughMs, lastObservedRevision, carryStage, carryNumerator });
}

type Route = { readonly from: CompartmentRole; readonly to: CompartmentRole;
  readonly speciesId: SpeciesId; readonly ngPerUnit: number };
const ROUTES: Partial<Record<MetabolicStage, Route>> = {
  'supply-digestive-solvent': { from: 'body-water', to: 'digestive-solvent', speciesId: 'water-liquid', ngPerUnit: CONSUMPTION_QUANTUM_NG },
  'supply-absorption-solvent': { from: 'body-water', to: 'absorbed-nutrients', speciesId: 'water-liquid', ngPerUnit: CONSUMPTION_QUANTUM_NG },
  'absorb-glucose': { from: 'digestive-lumen', to: 'absorbed-nutrients', speciesId: 'glucose-aqueous', ngPerUnit: 1 },
  'absorb-fructose': { from: 'digestive-lumen', to: 'absorbed-nutrients', speciesId: 'fructose-aqueous', ngPerUnit: 1 },
  'remove-water': { from: 'metabolic-water', to: 'water-output', speciesId: 'water-liquid', ngPerUnit: 1 },
  'remove-carbon-dioxide': { from: 'metabolic-carbon-dioxide', to: 'carbon-dioxide-output', speciesId: 'carbon-dioxide', ngPerUnit: 1 },
};
type ReactionRoute = { equation: BalancedReaction; inputs: readonly CompartmentRole[]; outputs: readonly CompartmentRole[] };
function reactionRoute(stage: MetabolicStage): ReactionRoute | undefined {
  if (stage === 'hydrolysis') {
    // Chemistry canonical order: sucrose-aqueous, water-liquid; glucose, fructose.
    return { equation: SUCROSE_HYDROLYSIS, inputs: ['digestive-lumen', 'digestive-solvent'],
      outputs: ['digestive-lumen', 'digestive-lumen'] };
  }
  if (stage === 'oxidize-glucose' || stage === 'oxidize-fructose') {
    // Chemistry canonical order: oxygen, hexose; carbon dioxide, water.
    return { equation: stage === 'oxidize-glucose' ? GLUCOSE_OXIDATION : FRUCTOSE_OXIDATION,
      inputs: ['oxygen-supply', 'absorbed-nutrients'], outputs: ['metabolic-carbon-dioxide', 'metabolic-water'] };
  }
  return undefined;
}

const asUnits = (massNg: number, perUnit: number): number => Number(BigInt(massNg) / BigInt(perUnit));
const min = (a: bigint,b: bigint): bigint => a < b ? a : b;
const ngForTerm = (term: { speciesId: SpeciesId; coefficient: number }): number =>
  getSpecies(term.speciesId).molarMassMgPerMol * term.coefficient;

/** Pure, one selected stage per contiguous interval. Never executes a
 * physical transformation or modifies physiological or energy state. */
export function planMetabolicInterval(inputState: MetabolismState, input: HypotheticalBoundary,
  request: MetabolicInterval): MetabolicPlan {
  const state = restoreMetabolismState(inputState);
  record(request, 'metabolic interval');
  const { stage } = request;
  const rateUnit = stageRateUnit(stage);
  const startMs = safeInteger(request.startMs, 'interval start');
  const endMs = safeInteger(request.endMs, 'interval end', 1);
  if (startMs !== state.throughMs || endMs <= startMs) throw new RangeError('Duplicate, overlapping or noncontiguous metabolic interval');
  const boundary = copyBoundary(state.config.agentId, state.config.compartments, input);
  if (safeInteger(request.expectedInventoryRevision, 'expected inventory revision') !== boundary.inventoryRevision ||
      boundary.inventoryRevision < state.lastObservedRevision) throw new RangeError('Stale metabolic boundary revision');

  const definitions = state.config.compartments;
  const lookup = new Map(definitions.map((d,i) => [d.role, { d, contents: new Map(boundary.compartments[i]!.contents.map(s => [s.speciesId,s.massNg])) }]));
  const has = (role: CompartmentRole) => lookup.has(role);
  const mass = (role: CompartmentRole, species: SpeciesId) => lookup.get(role)?.contents.get(species) ?? 0;
  const free = (role: CompartmentRole) => {
    const item = lookup.get(role);
    if (!item) return 0;
    return [...item.contents.values()].reduce((remaining,n) => remaining - n, item.d.capacityNg);
  };
  const changes: ProposedMassChange[] = [];
  const change = (role: CompartmentRole, speciesId: SpeciesId, deltaNg: number) => {
    if (deltaNg === 0) return;
    const item = lookup.get(role)!;
    const after = safeInteger(mass(role,speciesId) + deltaNg, 'projected mass');
    if (after === 0) item.contents.delete(speciesId); else item.contents.set(speciesId,after);
    changes.push(Object.freeze({ ownerId: item.d.ownerId, speciesId, deltaNg }));
  };

  const permission = state.config.permissions.find(p => p.stage === stage);
  const rate = permission?.unitsPerHour ?? 0;
  const demand = BigInt(state.carryStage === stage ? state.carryNumerator : 0) +
    BigInt(rate) * BigInt(endMs - startMs);
  const budget = demand / BigInt(MS_PER_HOUR);
  let limit = Number.MAX_SAFE_INTEGER;
  const constraints: { label: string; units: number }[] = [];
  const bound = (label: string, units: number) => {
    constraints.push({ label, units });
    limit = Math.min(limit, units);
  };
  const requireRole = (role: CompartmentRole) => {
    if (!has(role)) bound('unregistered:' + role, 0);
  };
  const solvent = state.config.minimumSolventNg;
  const requireSolvent = (role: CompartmentRole) => {
    requireRole(role);
    if (mass(role,'water-liquid') < solvent) bound('solvent:' + role, 0);
  };
  const route = ROUTES[stage];
  const rr = reactionRoute(stage);

  if (stage === 'dissolve') bound('unsupported-dissolution', 0);
  else if (!permission) bound('stage-not-permitted', 0);
  else if (rate === 0) bound('zero-rate', 0);
  else if (route) {
    requireRole(route.from); requireRole(route.to);
    if (stage === 'absorb-glucose' || stage === 'absorb-fructose') {
      requireSolvent('digestive-solvent'); requireSolvent('absorbed-nutrients');
    }
    bound('reactant:' + route.from + ':' + route.speciesId, asUnits(mass(route.from,route.speciesId),route.ngPerUnit));
    bound('capacity:' + route.to, asUnits(free(route.to),route.ngPerUnit));
  } else if (rr) {
    for (const role of [...rr.inputs,...rr.outputs]) requireRole(role);
    if (stage === 'hydrolysis') requireSolvent('digestive-solvent');
    else requireSolvent('absorbed-nutrients');
    const net = new Map<CompartmentRole,number>();
    rr.equation.reactants.forEach((term,i) => {
      const role = rr.inputs[i]!;
      const available = mass(role,term.speciesId);
      const usable = stage === 'hydrolysis' && term.speciesId === 'water-liquid'
        ? Math.max(0, available - solvent) : available;
      const per = ngForTerm(term);
      bound('reactant:' + role + ':' + term.speciesId, asUnits(usable,per));
      net.set(role,(net.get(role) ?? 0) - per);
    });
    rr.equation.products.forEach((term,i) => {
      const role = rr.outputs[i]!;
      net.set(role,(net.get(role) ?? 0) + ngForTerm(term));
    });
    for (const [role,per] of net) if (per > 0) bound('capacity:' + role, asUnits(free(role),per));
  } else throw new RangeError('Unsupported stage');

  const plannedUnits = Number(min(budget,BigInt(limit)));
  const limitingFactors = constraints.filter(c => c.units === plannedUnits && BigInt(c.units) <= budget).map(c => c.label);
  if (budget <= BigInt(limit)) limitingFactors.push('rate-budget');
  let reaction: ReactionResult | null = null;
  if (plannedUnits > 0 && route) {
    const ng = plannedUnits * route.ngPerUnit;
    change(route.from,route.speciesId,-ng);
    change(route.to,route.speciesId,ng);
  } else if (plannedUnits > 0 && rr) {
    const extentMol = plannedUnits / MICROMOLES_PER_MOL;
    // Pass only the exact selected reaction portion, never duplicate the
    // compartment stock. The integer proposal remains the accounting boundary.
    reaction = planReaction(rr.equation, rr.equation.reactants.map(t => ({
      speciesId: t.speciesId, amountMol: extentMol * t.coefficient,
    })), extentMol);
    // Existing chemistry is double precision; fail closed if the reference
    // result does not agree with the exact selected stoichiometric portion.
    const agrees = (a: number,b: number) => Math.abs(a-b) <= 32 * Number.EPSILON * Math.max(Math.abs(a),Math.abs(b));
    if (!agrees(reaction.extentMol,extentMol)) throw new RangeError('Reaction extent cannot be represented');
    const verify = (terms: BalancedReaction['reactants'], quantities: ReactionResult['consumed']) => {
      for (const t of terms) {
        const q = quantities.find(x => x.speciesId === t.speciesId);
        if (!q || !agrees(q.massKg, plannedUnits * ngForTerm(t) / 1e12) ||
            !agrees(q.amountMol,extentMol*t.coefficient)) throw new RangeError('Reaction quantity cannot be represented');
      }
    };
    verify(rr.equation.reactants,reaction.consumed);
    verify(rr.equation.products,reaction.produced);
    rr.equation.reactants.forEach((t,i) => change(rr.inputs[i]!,t.speciesId,-plannedUnits*ngForTerm(t)));
    rr.equation.products.forEach((t,i) => change(rr.outputs[i]!,t.speciesId,plannedUnits*ngForTerm(t)));
  }
  if (changes.reduce((sum,c) => sum + BigInt(c.deltaNg),0n) !== 0n) throw new Error('Unbalanced mass proposal');
  const projection = copyBoundary(state.config.agentId,definitions,{
    kind: 'hypothetical', agentId: state.config.agentId, inventoryRevision: boundary.inventoryRevision,
    compartments: definitions.map(d => ({ ownerId: d.ownerId,
      contents: [...lookup.get(d.role)!.contents].map(([speciesId,massNg]): SpeciesMass => ({ speciesId,massNg })) })),
  }).compartments;
  // Only retain a fractional processing budget if capacity/reactants permit
  // at least one further whole unit; never accumulate unavailable demand.
  const carryNumerator = BigInt(limit) > budget ? Number(demand % BigInt(MS_PER_HOUR)) : 0;
  const nextState: MetabolismState = Object.freeze({ ...state, throughMs: endMs,
    lastObservedRevision: boundary.inventoryRevision, carryNumerator, carryStage: carryNumerator > 0 ? stage : null });
  return Object.freeze({ kind: 'metabolic-proposal', agentId: state.config.agentId, inventoryRevision: boundary.inventoryRevision,
    startMs,endMs,stage,rateUnit,plannedUnits,limitingFactors: Object.freeze(limitingFactors),
    changes: Object.freeze(changes), projectedCompartments: projection, reaction,
    referenceEnergyReleaseJ: reaction?.referenceEnergyReleaseJ ?? 0,
    referenceEnergyRequiredJ: reaction?.referenceEnergyRequiredJ ?? 0,
    metabolicEnergyCreditedJ: 0, nextState });
}
