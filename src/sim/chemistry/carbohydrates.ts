import { createReaction } from './reactions.js';

/** Chemical reference reaction for already dissolved sucrose, not dissolution
 * of crystals, a kinetic digestion model or an inventory action. */
export const SUCROSE_HYDROLYSIS = createReaction({
  id: 'sucrose-hydrolysis-aqueous',
  reactants: [
    { speciesId: 'sucrose-aqueous', coefficient: 1 },
    { speciesId: 'water-liquid', coefficient: 1 },
  ],
  products: [
    { speciesId: 'glucose-aqueous', coefficient: 1 },
    { speciesId: 'fructose-aqueous', coefficient: 1 },
  ],
});

/** Net reference oxidation with gaseous oxygen and CO2, pure liquid water.
 * Not an intracellular pathway, oxygen transport model or ATP yield. */
export const GLUCOSE_OXIDATION = createReaction({
  id: 'glucose-oxidation-reference',
  reactants: [
    { speciesId: 'glucose-aqueous', coefficient: 1 },
    { speciesId: 'oxygen', coefficient: 6 },
  ],
  products: [
    { speciesId: 'carbon-dioxide', coefficient: 6 },
    { speciesId: 'water-liquid', coefficient: 6 },
  ],
});

export const FRUCTOSE_OXIDATION = createReaction({
  id: 'fructose-oxidation-reference',
  reactants: [
    { speciesId: 'fructose-aqueous', coefficient: 1 },
    { speciesId: 'oxygen', coefficient: 6 },
  ],
  products: [
    { speciesId: 'carbon-dioxide', coefficient: 6 },
    { speciesId: 'water-liquid', coefficient: 6 },
  ],
});
