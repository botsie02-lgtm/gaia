import test from 'node:test';
import assert from 'node:assert/strict';
import {
  SPECIES, ELEMENT_IDS, ATOMIC_MASS_MG_PER_MOL, getSpecies,
  createReaction, planReaction, massKgToMoles, molesToMassKg,
  SUCROSE_HYDROLYSIS, GLUCOSE_OXIDATION, FRUCTOSE_OXIDATION, CARBON_OXIDATION,
} from '../.sim-test/chemistry/index.js';

const S = 'sucrose-aqueous', X = 'sucrose-solid', G = 'glucose-aqueous',
  F = 'fructose-aqueous', W = 'water-liquid', O = 'oxygen', D = 'carbon-dioxide';
const q = (speciesId, amountMol) => ({ speciesId, amountMol });
const t = (speciesId, coefficient) => ({ speciesId, coefficient });
const eq = (reactants, products) => ({ id: 'fixture', reactants, products });
const amount = (records, id) => records.find(x => x.speciesId === id)?.amountMol ?? 0;
const near = (a, b, rel = 1e-12) => assert.ok(
  Math.abs(a-b) <= rel * Math.max(Math.abs(a), Math.abs(b)), `${a} != ${b}`);

// Independent calculation: do not use the planner's mass or energy totals.
const molarKg = { [S]: .342297, [X]: .342297, [G]: .180156, [F]: .180156,
  [W]: .018015, [O]: .031998, [D]: .044009 };
const composition = { [S]: [12,22,11], [X]: [12,22,11], [G]: [6,12,6],
  [F]: [6,12,6], [W]: [0,2,1], [O]: [0,0,2], [D]: [1,0,2] };
const formation = { [S]: -2220840, [X]: -2222900, [G]: -1262190,
  [F]: -1259410, [W]: -285830, [O]: 0, [D]: -393510 };
const mass = a => a.reduce((n, x) => n + molarKg[x.speciesId]*x.amountMol, 0);
const atoms = (a, i) => a.reduce((n,x) => n+composition[x.speciesId][i]*x.amountMol,0);
const enthalpy = a => a.reduce((n,x) => n+formation[x.speciesId]*x.amountMol,0);
function totals(before, after) {
  near(mass(before),mass(after));
  for(let i=0;i<3;i++) near(atoms(before,i),atoms(after,i));
}
function audit(before, plan) {
  const after = [...plan.remaining,...plan.produced];
  totals(before,after);
  totals(plan.consumed,plan.produced);
  near(plan.consumedMassKg,mass(plan.consumed));
  near(plan.producedMassKg,mass(plan.produced));
  for(const x of [...plan.consumed,...after]) near(x.massKg,x.amountMol*molarKg[x.speciesId]);
  for(const x of plan.consumed) assert.ok(x.amountMol <= amount(before,x.speciesId));
  near(enthalpy(plan.produced)-enthalpy(plan.consumed),plan.chemicalEnthalpyChangeJ);
  // Compare the full ledger at its absolute enthalpy scale (avoid cancellation).
  near(enthalpy(before)+plan.chemicalEnthalpyChangeJ,enthalpy(after));
  assert.equal(plan.referenceEnergyReleaseJ,Math.max(0,-plan.chemicalEnthalpyChangeJ));
  assert.equal(plan.referenceEnergyRequiredJ,Math.max(0,plan.chemicalEnthalpyChangeJ));
}
// Fixture-only aggregation of separate outputs for the next hypothetical stage.
// No inventory adapter or commit, no implicit water/oxygen additions.
function nextFeed(plan) {
  const m = new Map();
  for(const x of [...plan.remaining,...plan.produced]) m.set(x.speciesId,(m.get(x.speciesId)??0)+x.amountMol);
  return [...m].map(([id,n])=>q(id,n));
}

test('hydrogen extension and phase-specific identities use consistent molar masses', () => {
  assert.deepEqual(ELEMENT_IDS,['C','O','H']);
  assert.deepEqual(ATOMIC_MASS_MG_PER_MOL,{C:12011,O:15999,H:1008});
  for(const id of Object.keys(molarKg)) {
    const s=getSpecies(id);
    const [C,H,O]=composition[id];
    assert.deepEqual(s.atoms,{C,H,O});
    near(s.molarMassKgPerMol,molarKg[id]);
    assert.equal(s.formationEnthalpyJPerMol,formation[id]);
    assert.ok(Object.isFrozen(s)&&Object.isFrozen(s.atoms));
    for(const n of [0,.125,1,17.25]) near(massKgToMoles(id,molesToMassKg(id,n)),n);
  }
  assert.equal(SPECIES[G].formula,SPECIES[F].formula);
  assert.notEqual(SPECIES[G].id,SPECIES[F].id);
  assert.notEqual(SPECIES[G].formationEnthalpyJPerMol,SPECIES[F].formationEnthalpyJPerMol);
  assert.deepEqual([X,S,G,F,W,O,D].map(id=>SPECIES[id].phase),
    ['solid','aqueous','aqueous','aqueous','liquid','gas','gas']);
  assert.equal(CARBON_OXIDATION.deltaEnthalpyJPerMolExtent,-393510);
});

test('aqueous hydrolysis uses exactly one water and yields distinct isomers',()=>{
  const feed=[q(S,1),q(W,1)];
  const p=planReaction(SUCROSE_HYDROLYSIS,feed,1);
  assert.equal(p.extentMol,1);
  assert.equal(p.reaction.massMgPerMolExtent,360312);
  assert.equal(amount(p.consumed,W),1);
  assert.equal(amount(p.produced,G),1);
  assert.equal(amount(p.produced,F),1);
  assert.equal(p.chemicalEnthalpyChangeJ,-14930);
  near(p.producedMassKg,.360312);
  audit(feed,p);
});

test('finite water limits hydrolysis and unreacted sucrose remains',()=>{
  const feed=[q(S,2),q(W,.75),q(O,3)];
  const p=planReaction(SUCROSE_HYDROLYSIS,feed,2);
  assert.equal(p.maximumExtentMol,.75);
  assert.equal(p.extentMol,.75);
  assert.deepEqual(p.limitingReactants,[W]);
  assert.equal(amount(p.remaining,S),1.25);
  assert.equal(amount(p.remaining,W),0);
  assert.equal(amount(p.remaining,O),3);
  assert.equal(amount(p.produced,G),.75);
  assert.equal(amount(p.produced,F),.75);
  near(p.consumedMassKg,.270234);
  assert.equal(p.referenceEnergyReleaseJ,11197.5);
  audit(feed,p);
});

test('solid sucrose is not dissolved sucrose; absent water grants no reaction',()=>{
  for(const feed of [[q(X,2),q(W,1)],[q(S,2)],[q(S,1),q(W,1)]]) {
    const p=planReaction(SUCROSE_HYDROLYSIS,feed,feed.length===2&&feed[0].speciesId===S?0:1);
    assert.equal(p.extentMol,0);
    assert.equal(p.referenceEnergyReleaseJ,0);
    assert.ok(p.produced.every(x=>x.amountMol===0));
    audit(feed,p);
  }
});

test('reference oxidation is separately balanced with all gaseous and liquid products',()=>{
  for(const [rule,id,delta] of [[GLUCOSE_OXIDATION,G,-2813850],[FRUCTOSE_OXIDATION,F,-2816630]]) {
    const feed=[q(id,1),q(O,6)];
    const p=planReaction(rule,feed,1);
    assert.equal(p.extentMol,1);
    assert.equal(p.reaction.massMgPerMolExtent,372144);
    assert.equal(amount(p.consumed,O),6);
    assert.equal(amount(p.produced,D),6);
    assert.equal(amount(p.produced,W),6);
    assert.equal(p.chemicalEnthalpyChangeJ,delta);
    near(p.producedMassKg,.372144);
    audit(feed,p);
  }
});

test('two-stage finite-water and finite-oxygen trace retains all species and reference energy',()=>{
  const feed=[q(S,2),q(W,.75),q(O,3)];
  const a=planReaction(SUCROSE_HYDROLYSIS,feed,2);
  const middle=nextFeed(a);
  const b=planReaction(GLUCOSE_OXIDATION,middle,1);
  const end=nextFeed(b);
  audit(feed,a); audit(middle,b); totals(feed,end);
  assert.equal(b.extentMol,.5);
  assert.deepEqual(b.limitingReactants,[O]);
  assert.equal(amount(end,S),1.25);
  assert.equal(amount(end,G),.25);
  assert.equal(amount(end,F),.75);
  assert.equal(amount(end,O),0);
  assert.equal(amount(end,D),3);
  assert.equal(amount(end,W),3);
  near(b.consumedMassKg,.186072);
  const delta=a.chemicalEnthalpyChangeJ+b.chemicalEnthalpyChangeJ;
  assert.equal(delta,-1418122.5);
  near(enthalpy(end),enthalpy(feed)+delta);
  console.log('GAIA_CARBOHYDRATE_CHEMISTRY',JSON.stringify({
    hydrolysis:{extent:a.extentMol,consumed:a.consumed,produced:a.produced,deltaJ:a.chemicalEnthalpyChangeJ},
    oxidation:{extent:b.extentMol,consumed:b.consumed,produced:b.produced,deltaJ:b.chemicalEnthalpyChangeJ},
    final:end,inputKg:mass(feed),outputKg:mass(end),deltaJ:delta,
    massResidualKg:mass(end)-mass(feed),
    elementalResidualMol:[0,1,2].map(i=>atoms(end,i)-atoms(feed,i)),
    referenceLedgerResidualJ:enthalpy(end)-enthalpy(feed)-delta,
  }));
});

test('complete staged oxidation obeys Hess law without crediting nutrition metadata',()=>{
  const feed=[q(S,1),q(W,1),q(O,12)];
  const a=planReaction(SUCROSE_HYDROLYSIS,feed,1);
  const b=planReaction(GLUCOSE_OXIDATION,nextFeed(a),1);
  const c=planReaction(FRUCTOSE_OXIDATION,nextFeed(b),1);
  const end=nextFeed(c);
  audit(feed,a);audit(nextFeed(a),b);audit(nextFeed(b),c);totals(feed,end);
  const net=planReaction(eq([t(S,1),t(O,12)],[t(D,12),t(W,11)]),[q(S,1),q(O,12)],1);
  const delta=a.chemicalEnthalpyChangeJ+b.chemicalEnthalpyChangeJ+c.chemicalEnthalpyChangeJ;
  assert.equal(delta,-5645410);
  assert.equal(net.chemicalEnthalpyChangeJ,delta);
  assert.equal(amount(end,D),12);
  assert.equal(amount(end,W),12); // includes the initial mol of water in the system
  near(enthalpy(end),enthalpy(feed)+delta);
  const forged={...GLUCOSE_OXIDATION,deltaEnthalpyJPerMolExtent:0,
    grossCombustionEnergyJPerKg:16490000,referenceFoodEnergyJPerKg:16000000};
  assert.deepEqual(planReaction(forged,[q(G,1),q(O,6)],1),
    planReaction(GLUCOSE_OXIDATION,[q(G,1),q(O,6)],1));
});

test('missing oxygen and wrong carbohydrate identities never imply energy or conversion',()=>{
  for(const feed of [[q(G,1)],[q(F,1),q(O,6)],[q(S,1),q(O,6)]]) {
    const p=planReaction(GLUCOSE_OXIDATION,feed,1);
    assert.equal(p.extentMol,0);assert.equal(p.chemicalEnthalpyChangeJ,0);audit(feed,p);
  }
});

test('hydrogen imbalance and omitted water or gas reject before even zero extent',()=>{
  const bad=[
    // C and O balance but H does not: 1 glucose -> 6 CO + 6 H2O needs extra O,
    // use 1 glucose -> 6 CO (C and O exactly match).
    eq([t(G,1)],[t('carbon-monoxide',6)]),
    eq([t(S,1)],[t(G,1),t(F,1)]),
    eq([t(G,1),t(O,6)],[t(D,6)]),
    eq([t(G,1),t(O,6)],[t(W,6)]),
    eq([t(S,1),t('water-gas',1)],[t(G,1),t(F,1)]),
    eq([t(S,1),t(W,1)],[t('glucose-solid',1),t(F,1)]),
  ];
  assert.throws(()=>createReaction(bad[0]),/Unbalanced element: H/);
  for(const rule of bad) {
    assert.throws(()=>createReaction(rule));assert.throws(()=>planReaction(rule,[],0));
  }
});

test('reverse hydrolysis reports a reference energy demand without a grant',()=>{
  const feed=[q(G,1),q(F,1)];
  const p=planReaction(eq(SUCROSE_HYDROLYSIS.products,SUCROSE_HYDROLYSIS.reactants),feed,1);
  assert.equal(p.chemicalEnthalpyChangeJ,14930);
  assert.equal(p.referenceEnergyRequiredJ,14930);
  assert.equal(p.referenceEnergyReleaseJ,0);
  audit(feed,p);
});

test('carbohydrate plans are detached immutable and deterministic',()=>{
  const feed=[q(S,2),q(W,.75),q(O,3)];
  const p=planReaction(SUCROSE_HYDROLYSIS,feed,2);
  assert.deepEqual(planReaction(SUCROSE_HYDROLYSIS,[...feed].reverse(),2),p);
  const reversed=eq([...SUCROSE_HYDROLYSIS.reactants].reverse(),[...SUCROSE_HYDROLYSIS.products].reverse());
  assert.deepEqual(planReaction({...reversed,id:SUCROSE_HYDROLYSIS.id},feed,2),p);
  feed[0].amountMol=99;
  assert.equal(amount(p.remaining,S),1.25);
  for(const x of [p,p.reaction,p.reaction.reactants,p.reaction.products,p.consumed,p.produced,p.remaining,p.limitingReactants,...p.consumed,...p.produced,...p.remaining]) assert.ok(Object.isFrozen(x));
  assert.deepEqual(JSON.parse(JSON.stringify(p)),p);
});

test('invalid quantities, unsupported states and numerical extremes fail closed',()=>{
  for(const n of [-1,NaN,Infinity,-Infinity,Number.MIN_VALUE,'1',null]) {
    assert.throws(()=>planReaction(SUCROSE_HYDROLYSIS,[q(S,n)],0));
    assert.throws(()=>planReaction(SUCROSE_HYDROLYSIS,[],n));
  }
  assert.throws(()=>planReaction(SUCROSE_HYDROLYSIS,[q(S,1),q(S,1)],1));
  assert.throws(()=>planReaction(GLUCOSE_OXIDATION,[q('oxygen-aqueous',6)],0));
  assert.throws(()=>planReaction(GLUCOSE_OXIDATION,[q(G,1e20),q(O,6)],1));
  assert.throws(()=>planReaction(GLUCOSE_OXIDATION,[q(G,1e304),q(O,6e304)],1e304));
  assert.throws(()=>planReaction(SUCROSE_HYDROLYSIS,[q(S,2**-1022),q(W,1)],1));
  assert.throws(()=>createReaction(eq([t(G,Number.MAX_SAFE_INTEGER),t(O,6)],[t(D,6),t(W,6)])));
});

test('varied partial extents conserve all three elements and reference ledger',()=>{
  for(let i=1;i<=40;i++) {
    const feed=[q(S,i/7),q(W,(41-i)/13),q(O,3),q(G,.25),q(F,.5)];
    const a=planReaction(SUCROSE_HYDROLYSIS,feed,i/19);
    const middle=nextFeed(a);
    const b=planReaction(GLUCOSE_OXIDATION,middle,i/23);
    audit(feed,a);audit(middle,b);totals(feed,nextFeed(b));
  }
});
