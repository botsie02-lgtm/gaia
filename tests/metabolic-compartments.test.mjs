import test from 'node:test';
import assert from 'node:assert/strict';
import { PhysicalInventory } from '../.sim-test/inventory/index.js';
import { PhysicalConsumption, SUCROSE_FOOD_PROFILE as F } from '../.sim-test/biology/consumption/index.js';
import { createBiologicalState } from '../.sim-test/biology/index.js';
import { getSpecies } from '../.sim-test/chemistry/index.js';
import { COMPARTMENT_ROLES, compartmentOwnerId, CONSUMPTION_QUANTUM_NG as Q,
  gridMassKgToNg, reactionMassNg, NG_PER_KG as KG, MS_PER_HOUR as H,
  createMetabolismState, restoreMetabolismState, planMetabolicInterval, stageRateUnit,
  METABOLIC_STAGES } from '../.sim-test/biology/metabolism/index.js';
import { observePhysicalCompartments, currentMaterialForSpecies } from '../.sim-test/biology/metabolism/physical-observation.js';

const A = 2, RESERVE = 10_000_000_000;
const owner = role => compartmentOwnerId(A,role);
const mass = (speciesId, massNg) => ({speciesId,massNg});
const mol = (speciesId, micromoles) => mass(speciesId,reactionMassNg(speciesId,micromoles));
const cfg = (overrides = {}) => ({
  agentId: A, biologicalProfileId:F.biologicalProfileId, minimumSolventNg:RESERVE,
  compartments: COMPARTMENT_ROLES.map(role => ({role,capacityNg:KG})),
  permissions:METABOLIC_STAGES.filter(s => s !== 'dissolve').map(stage => ({
    stage,unitsPerHour:stageRateUnit(stage)==='micromoles-extent'?2_000_000:
      stageRateUnit(stage)==='consumption-quanta'?1024:KG,
  })), ...overrides,
});
const init = (config = cfg(),revision=7) => createMetabolismState(config,revision);
const boundary = (state, contents = {},revision=7) => ({
  kind:'hypothetical',agentId:state.config.agentId,inventoryRevision:revision,
  compartments:state.config.compartments.map(d=>({ownerId:d.ownerId,contents:contents[d.role]??[]})),
});
const request = (state,stage,revision=7,duration=H) => ({
  startMs:state.throughMs,endMs:state.throughMs+duration,expectedInventoryRevision:revision,stage,
});
const plan = (state,b,stage,duration=H) => planMetabolicInterval(state,b,request(state,stage,b.inventoryRevision,duration));
const after = (b,p) => ({...b,compartments:p.projectedCompartments});
const get = (b,role,species) => b.compartments.find(c=>c.ownerId===owner(role))?.contents.find(s=>s.speciesId===species)?.massNg??0;
const total = b => b.compartments.flatMap(c=>c.contents).reduce((s,c)=>s+BigInt(c.massNg),0n);
const near = (a,b) => assert.ok(Math.abs(a-b)<=1e-10*Math.max(1,Math.abs(b)),`${a} != ${b}`);
function assertPlan(b,p) {
  const projected = after(b,p);
  assert.equal(total(b),total(projected));
  assert.equal(p.metabolicEnergyCreditedJ,0);
  assert.equal(p.inventoryRevision,b.inventoryRevision);
  assert.equal(p.changes.reduce((n,c)=>n+BigInt(c.deltaNg),0n),0n);
  // Independently reconstruct the exact projected delta and atom ledger.
  for(const c of b.compartments) {
    const next=projected.compartments.find(x=>x.ownerId===c.ownerId);
    for(const species of new Set([...c.contents,...next.contents].map(s=>s.speciesId))) {
      const old=c.contents.find(s=>s.speciesId===species)?.massNg??0;
      const n=next.contents.find(s=>s.speciesId===species)?.massNg??0;
      assert.equal(n-old,p.changes.filter(d=>d.ownerId===c.ownerId&&d.speciesId===species).reduce((sum,d)=>sum+d.deltaNg,0));
    }
  }
  // Independent literal molar mass and atom counts (C,H,O) for reaction proposals.
  const chemistry = {'sucrose-aqueous':[342297,12,22,11],'water-liquid':[18015,0,2,1],
    'glucose-aqueous':[180156,6,12,6],'fructose-aqueous':[180156,6,12,6],
    oxygen:[31998,0,0,2],'carbon-dioxide':[44009,1,0,2]};
  if(p.reaction) {
    const atoms=[0n,0n,0n];
    for(const d of p.changes) {
      const [m,...counts]=chemistry[d.speciesId];
      assert.equal(BigInt(d.deltaNg)%BigInt(m),0n);
      const units=BigInt(d.deltaNg)/BigInt(m);
      counts.forEach((n,i)=>atoms[i]+=units*BigInt(n));
    }
    assert.deepEqual(atoms,[0n,0n,0n]);
  }
  return projected;
}

test('exact nanogram bridge retains grid values; stoichiometric quantities are usually off-grid',()=>{
  assert.equal(Q,976562500);
  assert.equal(gridMassKgToNg(1/1024),Q);
  assert.equal(gridMassKgToNg(.375),375_000_000_000);
  assert.equal(reactionMassNg('sucrose-aqueous',1),342297);
  assert.equal(reactionMassNg('water-liquid',1),18015);
  assert.equal(reactionMassNg('glucose-aqueous',1),180156);
  assert.equal(reactionMassNg('fructose-aqueous',1),180156);
  assert.equal(342297+18015,2*180156);
  assert.notEqual(reactionMassNg('glucose-aqueous',1_000_000)%Q,0);
  for(const v of [.1,-1,Infinity,NaN,'1',Number.MAX_SAFE_INTEGER/1024]) assert.throws(()=>gridMassKgToNg(v));
  assert.throws(()=>reactionMassNg('oxygen',Number.MAX_SAFE_INTEGER));
  assert.equal(currentMaterialForSpecies('sucrose-solid').materialId,'sucrose');
  assert.equal(currentMaterialForSpecies('water-liquid').phase,'liquid');
  for(const species of ['sucrose-aqueous','glucose-aqueous','fructose-aqueous','oxygen','carbon-dioxide']) assert.equal(currentMaterialForSpecies(species),null);
});

test('physical observer reads actual feed/drink/turnover samples without changing authority or dissolving crystals',()=>{
  const inventory=PhysicalInventory.initialize([
    {ownerId:'deposit:5',materialId:'sucrose',phase:'solid',massKg:.375,temperatureC:25},
    {ownerId:'hub:1',materialId:'water',phase:'liquid',massKg:.5,temperatureC:20},
  ]);
  const consumption=PhysicalConsumption.initialize(inventory,['hub:1'],[{
    agentId:A,config:{capacityKg:.5,thirstReliefPerKg:1},physiology:createBiologicalState(),
  }],{wasteOwners:['waste-water:2'],individuals:[{agentId:A,wasteOwnerId:'waste-water:2',lossMilligramsPerHour:125000}]},
  {sources:[{sourceOwnerId:'deposit:5',foodProfileId:F.id}],individuals:[{agentId:A,biologicalProfileId:F.biologicalProfileId,capacityKg:.5,hungerReliefPerKg:2}]});
  consumption.feed({kind:'feed',agentId:A,sourceOwnerId:'deposit:5',foodProfileId:F.id,sequence:1,massKg:.125,expectedInventoryRevision:0});
  consumption.drink({kind:'drink',agentId:A,sourceOwnerId:'hub:1',materialId:'water',phase:'liquid',sequence:1,massKg:.25,expectedInventoryRevision:1});
  consumption.advanceWaterTurnover({agentId:A,startMs:0,endMs:H,expectedInventoryRevision:2});
  const paired=()=>JSON.stringify([inventory.snapshot(),consumption.snapshot()]);
  const before=paired();
  const view=observePhysicalCompartments(inventory,consumption,A);
  assert.equal(view.kind,'physical-observation');
  assert.deepEqual(view.compartments.map(c=>[c.role,c.totalMassNg]),[
    ['digestive-food',125_000_000_000],['body-water',125_000_000_000],['waste-water',125_000_000_000]]);
  assert.equal(view.compartments[0].samples[0].speciesId,'sucrose-solid');
  assert.equal(view.compartments[0].samples[0].temperatureC,25);
  assert.ok(Object.isFrozen(view.compartments[0].samples[0]));
  assert.throws(()=>planMetabolicInterval(init(cfg(),3),view,request(init(cfg(),3),'hydrolysis',3)),/hypothetical/);
  assert.equal(paired(),before);
});

test('solid ingestion cannot be hydrolyzed or dissolved by a reference planner',()=>{
  const s=init();
  const b=boundary(s,{'digestive-food':[mass('sucrose-solid',.375*KG)],'digestive-solvent':[mass('water-liquid',.1*KG)]});
  const p=plan(s,b,'hydrolysis');
  assert.equal(p.plannedUnits,0);
  assert.ok(p.limitingFactors.includes('reactant:digestive-lumen:sucrose-aqueous'));
  assert.deepEqual(p.changes,[]);
  const d=plan(p.nextState,b,'dissolve');
  assert.equal(d.plannedUnits,0);
  assert.ok(d.limitingFactors.includes('unsupported-dissolution'));
  assert.equal(get(assertPlan(b,d),'digestive-food','sucrose-solid'),.375*KG);
});

test('water-limited hydrolysis preserves an explicit solvent reserve and exact C/H/O and mass',()=>{
  const s=init();
  const b=boundary(s,{'digestive-lumen':[mol('sucrose-aqueous',2_000_000)],
    'digestive-solvent':[mass('water-liquid',RESERVE+13_511_250_000)]});
  const p=plan(s,b,'hydrolysis');
  assert.equal(p.plannedUnits,750000);
  assert.ok(p.limitingFactors.includes('reactant:digestive-solvent:water-liquid'));
  const n=assertPlan(b,p);
  assert.equal(get(n,'digestive-solvent','water-liquid'),RESERVE);
  assert.equal(get(n,'digestive-lumen','sucrose-aqueous'),427_871_250_000);
  assert.equal(get(n,'digestive-lumen','glucose-aqueous'),135_117_000_000);
  assert.equal(get(n,'digestive-lumen','fructose-aqueous'),135_117_000_000);
  near(p.referenceEnergyReleaseJ,11197.5);
  assert.equal(p.referenceEnergyRequiredJ,0);
  assert.equal(plan(p.nextState,n,'hydrolysis').plannedUnits,0);
});

test('absence of explicit water or oxygen prevents reaction; no implied replenishment',()=>{
  const s=init();
  const b=boundary(s,{'digestive-lumen':[mol('sucrose-aqueous',1_000_000)],
    'absorbed-nutrients':[mol('glucose-aqueous',1_000_000),mass('water-liquid',RESERVE)]});
  assert.equal(plan(s,b,'hydrolysis').plannedUnits,0);
  assert.equal(plan(s,b,'oxidize-glucose').plannedUnits,0);
  const p=plan(s,b,'oxidize-glucose');
  assert.ok(p.limitingFactors.includes('reactant:oxygen-supply:oxygen'));
  assert.deepEqual(p.changes,[]);
});

test('oxygen-limited reference oxidation separates CO2/water and does not spend or credit energy',()=>{
  const s=init();
  const b=boundary(s,{'absorbed-nutrients':[mol('glucose-aqueous',750000),mass('water-liquid',RESERVE)],
    'oxygen-supply':[mol('oxygen',3_000_000)]});
  const p=plan(s,b,'oxidize-glucose');
  assert.equal(p.plannedUnits,500000);
  assert.ok(p.limitingFactors.includes('reactant:oxygen-supply:oxygen'));
  const n=assertPlan(b,p);
  assert.equal(get(n,'absorbed-nutrients','glucose-aqueous'),45_039_000_000);
  assert.equal(get(n,'oxygen-supply','oxygen'),0);
  assert.equal(get(n,'metabolic-carbon-dioxide','carbon-dioxide'),132_027_000_000);
  assert.equal(get(n,'metabolic-water','water-liquid'),54_045_000_000);
  near(p.referenceEnergyReleaseJ,1406925);
  assert.equal(plan(p.nextState,n,'oxidize-glucose').plannedUnits,0);
});

test('fructose identity is preserved, reference enthalpy differs, and glucose cannot substitute',()=>{
  const s=init();
  const b=boundary(s,{'absorbed-nutrients':[mol('fructose-aqueous',500000),mass('water-liquid',RESERVE)],
    'oxygen-supply':[mol('oxygen',3_000_000)]});
  assert.equal(plan(s,b,'oxidize-glucose').plannedUnits,0);
  const p=plan(s,b,'oxidize-fructose');
  assert.equal(p.plannedUnits,500000);
  near(p.referenceEnergyReleaseJ,1408315);
  assertPlan(b,p);
});

test('capacity bounds include net lumen increase and separate oxidation products',()=>{
  const s=init(cfg({compartments:cfg().compartments.map(d=>d.role==='digestive-lumen'?
    {...d,capacityNg:342_297_000_000+4_503_750_000}:d)}));
  const b=boundary(s,{'digestive-lumen':[mol('sucrose-aqueous',1_000_000)],
    'digestive-solvent':[mass('water-liquid',RESERVE+18_015_000_000)]});
  const p=plan(s,b,'hydrolysis');
  assert.equal(p.plannedUnits,250000);
  assert.ok(p.limitingFactors.includes('capacity:digestive-lumen'));
  const n=assertPlan(b,p);
  assert.equal(plan(p.nextState,n,'hydrolysis').plannedUnits,0);
  const full=init(cfg({compartments:cfg().compartments.map(d=>d.role==='metabolic-water'?{...d,capacityNg:0}:d)}));
  const ob=boundary(full,{'absorbed-nutrients':[mol('glucose-aqueous',1_000_000),mass('water-liquid',RESERVE)],
    'oxygen-supply':[mol('oxygen',6_000_000)]});
  const o=plan(full,ob,'oxidize-glucose');
  assert.equal(o.plannedUnits,0);
  assert.ok(o.limitingFactors.includes('capacity:metabolic-water'));
  assert.deepEqual(o.changes,[]);
});

test('absorption and removal are distinct permission-checked transfers and missing destinations block',()=>{
  const s=init();
  const b=boundary(s,{'digestive-lumen':[mol('glucose-aqueous',750000)],
    'digestive-solvent':[mass('water-liquid',RESERVE)],'absorbed-nutrients':[mass('water-liquid',RESERVE)],
    'metabolic-water':[mass('water-liquid',12345)],'metabolic-carbon-dioxide':[mass('carbon-dioxide',12345)]});
  const p=plan(s,b,'absorb-glucose');
  assert.equal(p.plannedUnits,135_117_000_000);
  const n=assertPlan(b,p);
  assert.equal(get(n,'digestive-lumen','glucose-aqueous'),0);
  assert.equal(get(n,'absorbed-nutrients','glucose-aqueous'),135_117_000_000);
  const w=plan(p.nextState,n,'remove-water');
  assert.equal(w.plannedUnits,12345);
  assert.equal(get(assertPlan(n,w),'water-output','water-liquid'),12345);
  const missing=init(cfg({compartments:cfg().compartments.filter(d=>d.role!=='carbon-dioxide-output')}));
  const mb=boundary(missing,{'metabolic-carbon-dioxide':[mass('carbon-dioxide',12345)]});
  const m=plan(missing,mb,'remove-carbon-dioxide');
  assert.equal(m.plannedUnits,0);
  assert.ok(m.limitingFactors.includes('unregistered:carbon-dioxide-output'));
  const denied=init(cfg({permissions:[]}));
  assert.ok(plan(denied,boundary(denied,{'metabolic-water':[mass('water-liquid',12345)]}),'remove-water').limitingFactors.includes('stage-not-permitted'));
  const saturated=init(cfg({compartments:cfg().compartments.map(d=>d.role==='absorbed-nutrients'?{...d,capacityNg:RESERVE}:d)}));
  const sb=boundary(saturated,{'digestive-lumen':[mol('glucose-aqueous',1)],'digestive-solvent':[mass('water-liquid',RESERVE)],
    'absorbed-nutrients':[mass('water-liquid',RESERVE)]});
  assert.ok(plan(saturated,sb,'absorb-glucose').limitingFactors.includes('capacity:absorbed-nutrients'));
});

test('water transport out of a legacy compartment preserves its grid and is explicitly permitted',()=>{
  const s=init(cfg({compartments:cfg().compartments.map(d=>d.role==='digestive-solvent'?{...d,capacityNg:Q+1}:d)}));
  const b=boundary(s,{'body-water':[mass('water-liquid',2*Q)]});
  const p=plan(s,b,'supply-digestive-solvent');
  assert.equal(p.plannedUnits,1);
  const n=assertPlan(b,p);
  assert.equal(get(n,'body-water','water-liquid'),Q);
  assert.equal(get(n,'digestive-solvent','water-liquid'),Q);
  assert.equal(plan(p.nextState,n,'supply-digestive-solvent').plannedUnits,0);
});

test('pure state progression validates interval/revision and restores bounded fractional budget',()=>{
  const s=init(cfg({permissions:[{stage:'remove-water',unitsPerHour:3}]}));
  const b=boundary(s,{'metabolic-water':[mass('water-liquid',3)]});
  const p=plan(s,b,'remove-water',H/6);
  assert.equal(p.plannedUnits,0);
  assert.equal(p.nextState.carryNumerator,H/2);
  const restored=restoreMetabolismState(JSON.parse(JSON.stringify(p.nextState)));
  assert.deepEqual(restored,p.nextState);
  assert.ok(Object.isFrozen(restored.config.compartments[0]));
  const next=plan(restored,b,'remove-water',H/6);
  assert.equal(next.plannedUnits,1);
  assert.deepEqual(next,plan(p.nextState,b,'remove-water',H/6));
  assert.throws(()=>planMetabolicInterval(restored,b,request(s,'remove-water')),/interval/);
  assert.throws(()=>planMetabolicInterval(restored,b,{...request(restored,'remove-water'),startMs:restored.throughMs+1}),/interval/);
  assert.throws(()=>planMetabolicInterval(restored,{...b,inventoryRevision:6},request(restored,'remove-water',6)),/revision/);
  assert.throws(()=>planMetabolicInterval(restored,b,request(restored,'remove-water',8)),/revision/);
  const empty=boundary(restored);
  assert.equal(plan(restored,empty,'remove-water',H/6).nextState.carryNumerator,0);
  assert.equal(plan(restored,b,'dissolve').nextState.carryNumerator,0);
});

test('malformed config, boundary, snapshot and extreme rates fail closed or clamp safely',()=>{
  for(const config of [cfg({biologicalProfileId:'unknown'}),cfg({minimumSolventNg:0}),
    cfg({compartments:[]}),cfg({compartments:[...cfg().compartments,cfg().compartments[0]]}),
    cfg({permissions:[{stage:'dissolve',unitsPerHour:1}]}),cfg({permissions:[{stage:'remove-water',unitsPerHour:-1}]}),
    cfg({compartments:cfg().compartments.map(d=>d.role==='body-water'?{...d,capacityNg:1}:d)})]) assert.throws(()=>init(config));
  const s=init(), b=boundary(s);
  const invalid=[
    {...b,agentId:3},{...b,compartments:b.compartments.slice(1)},
    {...b,compartments:[...b.compartments.slice(1),b.compartments[1]]},
    boundary(s,{'oxygen-supply':[mass('water-liquid',1)]}),
    boundary(s,{'metabolic-water':[mass('water-liquid',KG+1)]}),
    boundary(s,{'metabolic-water':[mass('water-liquid',1),mass('water-liquid',1)]}),
    boundary(s,{'body-water':[mass('water-liquid',1)]}),
  ];
  for(const bad of invalid) assert.throws(()=>plan(s,bad,'hydrolysis'));
  assert.throws(()=>restoreMetabolismState({...s,carryNumerator:H}));
  assert.throws(()=>restoreMetabolismState({...s,config:{...s.config,compartments:s.config.compartments.map((c,i)=>i===0?{...c,ownerId:'digestive-food:3'}:c)}}));
  const extreme=init(cfg({permissions:[{stage:'remove-water',unitsPerHour:Number.MAX_SAFE_INTEGER}]}));
  const e=plan(extreme,boundary(extreme,{'metabolic-water':[mass('water-liquid',1)]}),'remove-water',Number.MAX_SAFE_INTEGER);
  assert.equal(e.plannedUnits,1);
  assert.equal(e.nextState.carryNumerator,0);
});

test('deterministic hypothetical staged trace has zero mass discrepancy, no credit and no digestive food deletion',()=>{
  const run=()=>{
    let state=init();
    let b=boundary(state,{'digestive-food':[mass('sucrose-solid',.125*KG)],
      'digestive-lumen':[mol('sucrose-aqueous',2_000_000)],'digestive-solvent':[mass('water-liquid',RESERVE+13_511_250_000)],
      'absorbed-nutrients':[mass('water-liquid',RESERVE)],'oxygen-supply':[mol('oxygen',3_000_000)]});
    const original=JSON.stringify(b), initialNg=total(b);
    const rows=[];
    for(const stage of ['hydrolysis','absorb-glucose','oxidize-glucose','remove-carbon-dioxide','remove-water','dissolve']) {
      const previous=b;
      const p=plan(state,b,stage);
      b=assertPlan(b,p);
      state=restoreMetabolismState(JSON.parse(JSON.stringify(p.nextState)));
      rows.push({stage,units:p.plannedUnits,unit:p.rateUnit,limits:p.limitingFactors,
        referenceReleaseJ:p.referenceEnergyReleaseJ,creditJ:p.metabolicEnergyCreditedJ,throughMs:state.throughMs});
      if(stage==='hydrolysis') assert.equal(JSON.stringify(previous),original);
    }
    assert.equal(get(b,'digestive-food','sucrose-solid'),.125*KG);
    assert.equal(get(b,'carbon-dioxide-output','carbon-dioxide'),132_027_000_000);
    assert.equal(get(b,'water-output','water-liquid'),54_045_000_000);
    assert.equal(total(b),initialNg);
    return {rows,initialMassNg:initialNg.toString(),finalMassNg:total(b).toString(),state,b};
  };
  const report=run();assert.deepEqual(report,run());
  console.log('GAIA_METABOLIC_PLANNING '+JSON.stringify({rows:report.rows,initialMassNg:report.initialMassNg,finalMassNg:report.finalMassNg}));
});
