import test from 'node:test';
import assert from 'node:assert/strict';
import { CARBON_OXIDATION, SUCROSE_HYDROLYSIS, GLUCOSE_OXIDATION, getSpecies } from '../.sim-test/chemistry/index.js';
import { sensibleEnergyJ, stepThermalContact } from '../.sim-test/thermal/index.js';
import { planEnergyBudget as plan, predictAdiabaticTemperature as predict, ENERGY_REFERENCE } from '../.sim-test/physics/energy-accounting.js';

const base={boundary:'constant-pressure',pressurePa:100000,thermal:[],accounts:[]};
const rx=(equation,extentMol=1,reactantTemperatureC=25,productTemperatureC=25)=>({
  equation,extentMol,reactantTemperatureC,productTemperatureC,
  available:equation.reactants.map(t=>({speciesId:t.speciesId,amountMol:t.coefficient*extentMol})),
});
const acct=(id,flowJ,balanceJ,capacityJ,channel='heat',authorization='both')=>({id,flowJ,balanceJ,capacityJ,channel,authorization});
const water=(id,massKg,temperatureC,finalTemperatureC)=>({id,sample:{materialId:'water',phase:'liquid',massKg,temperatureC},finalTemperatureC});
const close=(a,b,tol=1e-8)=>assert.ok(Math.abs(a-b)<=tol, a+' != '+b);
const iso={id:'glucose-to-fructose',reactants:[{speciesId:'glucose-aqueous',coefficient:1}],products:[{speciesId:'fructose-aqueous',coefficient:1}]};
function audit(p) {
  const h = rows=>rows.reduce((s,q)=>s+q.amountMol*getSpecies(q.speciesId).formationEnthalpyJPerMol,0);
  const chemical=p.chemistry?h(p.chemistry.produced)-h(p.chemistry.consumed):0;
  const thermal=p.thermal.reduce((s,t)=>s+sensibleEnergyJ(t.after)-sensibleEnergyJ(t.before),0);
  const speciesH=rows=>rows.reduce((s,q)=>s+(q.speciesId==='carbon-dioxide'?q.amountMol*37.13:q.speciesId==='water-liquid'?q.massKg*4182:0),0);
  const speciesS=p.chemistry?speciesH(p.chemistry.produced)*(p.reactionTemperatures.productC-25)-
    speciesH(p.chemistry.consumed)*(p.reactionTemperatures.reactantC-25):0;
  const external=p.accounts.reduce((s,a)=>s+a.afterJ-a.beforeJ,0);
  close(chemical+thermal+speciesS+external+(p.pvWorkBySystemJ===null?0:-p.pvWorkBySystemJ),0,1e-6);
}
test('reference convention and exothermic carbon oxidation require finite destination',()=>{
  assert.deepEqual(ENERGY_REFERENCE,{temperatureC:25,pressurePa:100000,convention:'constant-pressure-standard-formation-enthalpy'});
  const reaction=rx(CARBON_OXIDATION);
  assert.throws(()=>plan({...base,reaction}));
  assert.throws(()=>plan({...base,reaction,accounts:[acct('sink',-393510,0,393509)]}));
  const p=plan({...base,reaction,accounts:[acct('sink',-393510,0,400000,'heat','receive')]});
  assert.equal(p.chemicalChangeJ,-393510);assert.equal(p.accounts[0].afterJ,393510);assert.equal(p.residualJ,0);audit(p);
  console.log('GAIA_ENERGY_EXOTHERMIC '+JSON.stringify({chemical:p.chemicalChangeJ,heat:p.heatIntoSystemJ,destination:p.accounts[0].afterJ,residual:p.residualJ}));
});
test('endothermic glucose isomerization rejects insufficient or unauthorized energy',()=>{
  const reaction=rx(iso);
  assert.throws(()=>plan({...base,reaction,accounts:[acct('heater',2780,2779,3000)]}));
  assert.throws(()=>plan({...base,reaction,accounts:[acct('heater',2780,3000,3000,'heat','receive')]}));
  const p=plan({...base,reaction,accounts:[acct('heater',2780,3000,3000,'heat','supply')]});
  assert.equal(p.chemicalChangeJ,2780);assert.equal(p.accounts[0].afterJ,220);audit(p);
  console.log('GAIA_ENERGY_ENDOTHERMIC '+JSON.stringify({chemical:p.chemicalChangeJ,input:p.inputEnergyJ,remaining:p.accounts[0].afterJ,insufficientRejected:true,residual:p.residualJ}));
});
test('hydrolysis and oxidation are separate reference releases, no nutrition credit',()=>{
  for(const [eq,value] of [[SUCROSE_HYDROLYSIS,14930],[GLUCOSE_OXIDATION,2813850]]){
    const p=plan({...base,reaction:rx(eq),accounts:[acct('sink',-value,0,value)]});
    assert.equal(p.chemicalChangeJ,-value);audit(p);
    assert.throws(()=>plan({...base,reaction:rx(eq),accounts:[acct('sink',-value,0,value)],grossReferenceEnergyJ:value}));
  }
});
test('constant pressure accounts separately for sensible heating, heat, work and storage',()=>{
  const p=plan({...base,reaction:rx(CARBON_OXIDATION),thermal:[water('bath',10,25,30)],
    accounts:[acct('heat',-100000,0,100000),acct('shaft',-50000,0,50000,'mechanical-work'),
      acct('store',-34410,0,34410,'storage')]});
  assert.equal(p.thermalChangeJ,209100);assert.equal(p.enthalpyChangeJ,-184410);
  assert.equal(p.heatIntoSystemJ,-100000);assert.equal(p.mechanicalWorkIntoSystemJ,-50000);assert.equal(p.storageIntoSystemJ,-34410);audit(p);
});
test('explicit PV boundary uses finite separate account and derives delta U, not double debit',()=>{
  const reaction=rx(CARBON_OXIDATION),accounts=[acct('heat',-393510,0,400000),acct('piston',-100,0,100,'pressure-volume-work')];
  const p=plan({...base,reaction,accounts,volumeChangeM3:.001});
  assert.equal(p.pvWorkBySystemJ,100);assert.equal(p.internalEnergyChangeJ,-393610);audit(p);
  assert.throws(()=>plan({...base,reaction,accounts}));
  assert.throws(()=>plan({...base,reaction,accounts:accounts.slice(0,1),volumeChangeM3:.001}));
  assert.throws(()=>plan({...base,boundary:'constant-volume',reaction,accounts}));
  assert.throws(()=>plan({...base,pressurePa:101325,reaction,accounts}));
});
test('fixed-phase adiabatic carbon reaction with finite isolated bath, reject high temperature and missing Cp',()=>{
  const {productTemperatureC,...reaction}=rx(CARBON_OXIDATION);
  const {finalTemperatureC,...bath}=water('bath',100,25,25);
  const request={boundary:base.boundary,pressurePa:base.pressurePa,reaction,thermal:[bath]};
  const p=predict(request);
  close(p.finalTemperatureC,25+393510/(418200+37.13),1e-12);
  assert.equal(p.budget.accounts.length,0);audit(p.budget);
  assert.deepEqual(p,predict(JSON.parse(JSON.stringify(request))));
  assert.throws(()=>predict({...request,thermal:[]}));
  const {productTemperatureC:_,...aq}=rx(SUCROSE_HYDROLYSIS);
  assert.throws(()=>predict({...request,reaction:aq}));
  console.log('GAIA_ENERGY_ADIABATIC '+JSON.stringify({temperatureC:p.finalTemperatureC,capacity:p.finalCapacityJPerK,sensible:p.budget.sensibleChangeJ,residual:p.budget.residualJ}));
});
test('thermal-only planner agrees with existing solver near reference without changing thermal model',()=>{
  const a=water('a',1,30,25),b=water('b',2,20,25);
  const r=stepThermalContact(a.sample,b.sample,{conductanceWPerK:100,tickDurationSeconds:10});
  const p=plan({...base,thermal:[{...a,finalTemperatureC:r.a.temperatureC},{...b,finalTemperatureC:r.b.temperatureC}]});
  audit(p);close(p.enthalpyChangeJ,0,1e-8);
  const q=predict({boundary:base.boundary,pressurePa:base.pressurePa,thermal:[{id:a.id,sample:a.sample},{id:b.id,sample:b.sample}]});
  close(q.finalTemperatureC,70/3);audit(q.budget);
});
test('reject invalid temperatures, phases, unknown identity, absent Cp, unavailable matter and unsupported dissolution',()=>{
  const reaction=rx(CARBON_OXIDATION);
  for(const t of [-274,31,Infinity,NaN])assert.throws(()=>plan({...base,reaction:{...reaction,productTemperatureC:t}}));
  assert.throws(()=>plan({...base,reaction:{...reaction,reactantTemperatureC:26}}));
  assert.throws(()=>plan({...base,reaction:{...reaction,available:[]}}));
  assert.throws(()=>plan({...base,reaction:{...reaction,extentMol:0}}));
  assert.throws(()=>plan({...base,thermal:[{...water('a',1,25,25),sample:{materialId:'water',phase:'gas',massKg:1,temperatureC:25}}]}));
  assert.throws(()=>plan({...base,thermal:[water('a',0,25,25)]}));
  const dissolution={id:'dissolve',reactants:[{speciesId:'sucrose-solid',coefficient:1}],products:[{speciesId:'sucrose-aqueous',coefficient:1}]};
  assert.throws(()=>plan({...base,reaction:rx(dissolution)}));
});
test('double-counting and fabricated chemical values cannot create an accepted budget',()=>{
  const reaction=rx(CARBON_OXIDATION),sink=acct('same',-393510,0,400000);
  assert.throws(()=>plan({...base,reaction,accounts:[sink,sink]}));
  assert.throws(()=>plan({...base,reaction,accounts:[sink],thermal:[water('same',1,25,25)]}));
  assert.throws(()=>plan({...base,reaction,accounts:[sink,{...sink,id:'other'}]}));
  assert.throws(()=>plan({...base,reaction:{...reaction,chemicalChangeJ:0},accounts:[sink]}));
  assert.throws(()=>plan({...base,reaction:{...reaction,equation:{...reaction.equation,deltaEnthalpyJPerMolExtent:0}}}));
  assert.throws(()=>plan({...base,reaction,accounts:[{...sink,channel:'nutrition'}]}));
  assert.throws(()=>plan({...base,thermal:[water('a',1,25,26),water('a',1,26,25)]}));
});
test('finite bounds, representable transfers, deterministic detached output and exact capacity',()=>{
  const reaction=rx(iso),source=acct('src',2780,2780,2780);
  const r={...base,reaction,accounts:[source]};const p=plan(r);
  assert.equal(p.accounts[0].afterJ,0);assert.deepEqual(p,plan(JSON.parse(JSON.stringify(r))));
  assert.ok(Object.isFrozen(p)&&Object.isFrozen(p.accounts[0]));source.balanceJ=1;assert.equal(p.accounts[0].beforeJ,2780);
  for(const bad of [Infinity,NaN,-1,Number.MIN_VALUE])assert.throws(()=>plan({...base,reaction,accounts:[acct('src',2780,bad,3000)]}));
  assert.throws(()=>plan({...base,reaction,accounts:[acct('src',2780,1e30,1e30)]}));
  assert.throws(()=>plan({...base,thermal:[water('a',Number.MAX_VALUE,25,26)]}));
  assert.throws(()=>plan({...base,reaction,accounts:[acct('src',2780,2780,Infinity)]}));
});

test('a nominally balanced transfer with an unresolved actual account delta is rejected',()=>{
  const reaction=rx(iso,.12345), q=2780*.12345;
  assert.throws(()=>plan({...base,reaction,accounts:[acct('large',q,1e9,1e9)]}));
  const p=plan({...base,reaction,accounts:[acct('exact',q,q,q)]});
  assert.equal(p.accounts[0].realizedFlowJ,q);audit(p);
});
