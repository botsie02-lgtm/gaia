/** Phase-specific chemical identities, not physical inventory material IDs.
 * Abridged CIAAW atomic weights and referenced standard formation enthalpies.
 * See docs/CHEMISTRY.md for sources, Hess-law derivations and limits.
 */
export type ElementId = 'C' | 'O' | 'H';
export type SpeciesId = 'carbon-graphite' | 'oxygen' | 'carbon-dioxide' | 'carbon-monoxide'
  | 'sucrose-solid' | 'sucrose-aqueous' | 'glucose-aqueous' | 'fructose-aqueous' | 'water-liquid';
/** Aqueous means dissolved solute, not pure liquid or an inventory phase. */
export type SpeciesPhase = 'solid' | 'liquid' | 'gas' | 'aqueous';

export const ELEMENT_IDS: readonly ElementId[] = Object.freeze(['C', 'O', 'H'] as const);
// Preserve the original four species' relative order for existing results.
export const SPECIES_IDS: readonly SpeciesId[] = Object.freeze([
  'carbon-graphite', 'carbon-dioxide', 'carbon-monoxide', 'oxygen',
  'sucrose-solid', 'sucrose-aqueous', 'glucose-aqueous', 'fructose-aqueous', 'water-liquid',
] as const);

/** Integer mg/mol, derived from rounded atomic weights in g/mol. */
export const ATOMIC_MASS_MG_PER_MOL: Readonly<Record<ElementId, number>> = Object.freeze({
  C: 12011, O: 15999, H: 1008,
});

export const CHEMICAL_REFERENCE = Object.freeze({
  temperatureK: 298.15, pressurePa: 100000,
  convention: 'standard-formation-enthalpy' as const,
});

export interface ChemicalSpecies {
  readonly id: SpeciesId;
  readonly formula: string;
  readonly phase: SpeciesPhase;
  readonly atoms: Readonly<Record<ElementId, number>>;
  readonly molarMassMgPerMol: number;
  readonly molarMassKgPerMol: number;
  readonly formationEnthalpyJPerMol: number;
}

function species(id: SpeciesId, formula: string, phase: SpeciesPhase,
  C: number, O: number, H: number, formationEnthalpyJPerMol: number): ChemicalSpecies {
  const atoms = Object.freeze({ C, O, H });
  const molarMassMgPerMol = ELEMENT_IDS.reduce(
    (sum, e) => sum + atoms[e] * ATOMIC_MASS_MG_PER_MOL[e], 0);
  return Object.freeze({ id, formula, phase, atoms, molarMassMgPerMol,
    molarMassKgPerMol: molarMassMgPerMol / 1e6, formationEnthalpyJPerMol });
}

// All numbers below are J/mol. Aqueous solutes use the chemical (not
// pH-transformed) infinitely dilute standard-state convention.
// IUPAC/IUBMB 1994 Table I, and CODATA water (pure liquid).
const GLUCOSE_AQ_H = -1262190;
const WATER_LIQUID_H = -285830;
// Hess's law with Tewari & Goldberg (1984), glucose(aq) -> fructose(aq).
const FRUCTOSE_AQ_H = GLUCOSE_AQ_H + 2780;
// Goldberg, Tewari & Ahluwalia (1989), aqueous hydrolysis, -14.93 kJ/mol.
// Derive the sucrose(aq) formation value; do not reuse crystalline sucrose.
const SUCROSE_AQ_H = GLUCOSE_AQ_H + FRUCTOSE_AQ_H - WATER_LIQUID_H + 14930;

export const SPECIES: Readonly<Record<SpeciesId, ChemicalSpecies>> = Object.freeze({
  'carbon-graphite': species('carbon-graphite', 'C', 'solid', 1, 0, 0, 0),
  oxygen: species('oxygen', 'O2', 'gas', 0, 2, 0, 0),
  'carbon-dioxide': species('carbon-dioxide', 'CO2', 'gas', 1, 2, 0, -393510),
  'carbon-monoxide': species('carbon-monoxide', 'CO', 'gas', 1, 1, 0, -110530),
  // NIST WebBook solid formation value derived from combustion (no Washburn corrections).
  'sucrose-solid': species('sucrose-solid', 'C12H22O11', 'solid', 12, 11, 22, -2222900),
  'sucrose-aqueous': species('sucrose-aqueous', 'C12H22O11', 'aqueous', 12, 11, 22, SUCROSE_AQ_H),
  'glucose-aqueous': species('glucose-aqueous', 'C6H12O6', 'aqueous', 6, 6, 12, GLUCOSE_AQ_H),
  'fructose-aqueous': species('fructose-aqueous', 'C6H12O6', 'aqueous', 6, 6, 12, FRUCTOSE_AQ_H),
  'water-liquid': species('water-liquid', 'H2O', 'liquid', 0, 1, 2, WATER_LIQUID_H),
});

export function getSpecies(id: SpeciesId): ChemicalSpecies {
  if (typeof id !== 'string' || !Object.hasOwn(SPECIES, id)) {
    throw new RangeError('Unsupported chemical species');
  }
  return SPECIES[id];
}
