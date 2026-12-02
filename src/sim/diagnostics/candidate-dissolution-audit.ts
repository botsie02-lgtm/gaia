/** Independent isolated candidate-reference dissolution observer. No runtime imports
 * from the executor, planner, material registry or production mass codec. */
import type { PhysicalInventory, PersistentSample, CandidateDissolutionReceipt } from '../inventory/index.js';
import type { CandidateDissolutionRequest, CandidateExperimentSample, CandidateSolutionSample, CandidateSolutionSnapshot } from '../chemistry/candidate-dissolution.js';

const NG=1e12, MAX=2**50, SUGAR=342297000000n, WATER=18015000000n;
const CONVENTION='calorimetric-reference-candidate-v1';
const MODEL='binary-sucrose-water-v1';
const CONFIG=['referenceId','crystalOwnerId','solventOwnerId','heatOwnerId','productOwnerId','productCapacityNg','pressurePa'];
const PURE=['sampleId','ownerId','materialId','phase','massKg','temperatureC'];
const COMPOSITE=['version','kind','model','energyConvention','sampleId','ownerId','solventWaterNg','dissolvedSucroseNg','temperatureMilliC','pressurePa'];
const REQUEST=['kind','referenceId','expectedRevision','crystalSampleId','solventSampleId','heatSampleId','crystalOwnerId','solventOwnerId','heatOwnerId','productOwnerId','requestedDissolvedNg'];
type Boundary = {
  readonly inventory:CandidateSolutionSnapshot;
  readonly revision:number;
  readonly nextSampleId:number;
  readonly owners:readonly {ownerId:string;samples:readonly CandidateExperimentSample[]}[];
  readonly lookups:readonly {sampleId:number;sample:CandidateExperimentSample|null}[];
};
export type CandidateDissolutionBoundary=Boundary;
function check(ok:unknown,label:string):asserts ok { if(!ok)throw new Error('Candidate audit: '+label); }
function same(a:unknown,b:unknown):boolean {
  if(a===b)return true;
  if(a===null||b===null||typeof a!=='object'||typeof b!=='object'||Array.isArray(a)!==Array.isArray(b))return false;
  const x=a as Record<string,unknown>,y=b as Record<string,unknown>,keys=Object.keys(x).sort(),other=Object.keys(y).sort();
  return keys.length===other.length&&keys.every((k,i)=>k===other[i]&&same(x[k],y[k]));
}
function equal(a:unknown,b:unknown,label:string):void {check(same(a,b),label);}
function fields(x:object,keys:readonly string[],label:string):void {
  check(x!==null&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===keys.length&&keys.every(k=>Object.hasOwn(x,k)),label);
}
function near(a:number,b:number,label:string,scale=Math.max(Math.abs(a),Math.abs(b))):void {
  check(Number.isFinite(a)&&Number.isFinite(b)&&Number.isFinite(scale)&&Math.abs(a-b)<=64*Number.EPSILON*scale,label);
}
const int=(n:number,min=1)=>Number.isSafeInteger(n)&&n>=min;
function ng(n:number):bigint {check(int(n)&&n<=MAX,'positive bounded nanogram quantity');return BigInt(n);}
function decode(kg:number):bigint {
  check(typeof kg==='number'&&Number.isFinite(kg)&&kg>0&&kg<=MAX/NG,'pure kg range');
  const n=Math.round(kg*NG);
  check(n/NG===kg,'noncanonical pure mass');return ng(n);
}
const composite=(s:CandidateExperimentSample):s is CandidateSolutionSample=>'kind' in s;
// Exact molality guard: d/(342297000000 ng/mol) / (w/1e12 kg) <= 2.
const inDomain=(d:bigint,w:bigint)=>d*1000000000000n<=2n*SUGAR*w;
function ownersOf(s:CandidateSolutionSnapshot){const c=s.config;return [c.crystalOwnerId,c.solventOwnerId,c.heatOwnerId,c.productOwnerId];}
/** Capture actual public views. Carry prior queries across adjacent boundaries,
 * including retired IDs and absent owners. No projected owner indexes. */
export function captureCandidateDissolutionBoundary(inv:PhysicalInventory,prior?:Boundary,extraOwners:readonly string[]=[],extraIds:readonly number[]=[]):Boundary{
  const s=inv.candidateSolutionSnapshot();
  const owners=[...new Set([...ownersOf(s),...s.samples.map(x=>x.ownerId),...(prior?.owners.map(x=>x.ownerId)??[]),...extraOwners])].sort();
  const ids=[...new Set([...s.samples.map(x=>x.sampleId),s.nextSampleId,...(prior?.lookups.map(x=>x.sampleId)??[]),...extraIds])].sort((a,b)=>a-b);
  // Public records are immutable in production; structured reconstruction
  // preserves invalid numbers rather than JSON-normalizing them.
  const copy=(x:CandidateExperimentSample)=>({...x});
  return {inventory:{...s,config:{...s.config},samples:s.samples.map(copy)},revision:inv.revision,nextSampleId:inv.nextSampleId,
    owners:owners.map(ownerId=>({ownerId,samples:inv.forCandidateOwner(ownerId).map(copy)})),
    lookups:ids.map(sampleId=>{const x=inv.getCandidateSample(sampleId);return {sampleId,sample:x?copy(x):null};})};
}
function inspect(b:Boundary){
  const s=b.inventory,c=s.config;
  fields(s,['version','kind','revision','nextSampleId','config','samples'],'snapshot schema/quarantine');
  check(s.version===3&&s.kind==='isolated-candidate-sucrose-dissolution'&&int(s.revision,0)&&int(s.nextSampleId)&&Array.isArray(s.samples),'snapshot identity');
  check(b.revision===s.revision&&b.nextSampleId===s.nextSampleId,'public revision/cursor mismatch');
  fields(c,CONFIG,'configuration fields');
  const registered=ownersOf(s);
  check(registered.every(x=>typeof x==='string'&&/^solution-candidate:[a-zA-Z0-9_-]+$/.test(x))&&new Set(registered).size===4&&c.pressurePa===100000&&c.referenceId===CONVENTION,'registered authority/reference');
  const capacity=ng(c.productCapacityNg),records=new Map<number,CandidateExperimentSample>();
  let previous=0,sucrose=0n,water=0n,productNg=0n,dissolvedNg=0n,solutionCount=0,heatSensibleJ=0,referenceJ=0,excessJ=0;
  for(const x of s.samples){
    check(int(x.sampleId)&&x.sampleId>previous&&x.sampleId<s.nextSampleId,'sample identity/order/allocation');
    previous=x.sampleId;records.set(x.sampleId,x);
    if(composite(x)){
      fields(x,COMPOSITE,'composite fields/duplicate holding');
      check(x.version===2&&x.kind==='binary-sucrose-water'&&x.model===MODEL&&x.energyConvention===CONVENTION&&x.ownerId===c.productOwnerId&&x.temperatureMilliC===25000&&x.pressurePa===100000,'composite convention/identity');
      const d=ng(x.dissolvedSucroseNg),w=ng(x.solventWaterNg);
      check(inDomain(d,w)&&d*1000n<=w*2113n&&d+w<=BigInt(MAX),'unsupported composite concentration/mass');
      sucrose+=d;water+=w;productNg+=d+w;dissolvedNg+=d;solutionCount++;
      const t=energyTerms(d,w);referenceJ+=t.diluteReferenceJ;excessJ+=t.excessEnthalpyJ;
    }else{
      fields(x,PURE,'pure record fields');
      const n=decode(x.massKg);
      if(x.ownerId===c.crystalOwnerId){
        check(x.materialId==='sucrose'&&x.phase==='solid'&&x.temperatureC===25,'crystal identity');sucrose+=n;
      }else{
        check(x.materialId==='water'&&x.phase==='liquid'&&(x.ownerId===c.solventOwnerId||x.ownerId===c.heatOwnerId),'pure water identity/authority');
        check(Number.isFinite(x.temperatureC)&&x.temperatureC>=25&&x.temperatureC<=30&&(x.ownerId===c.heatOwnerId||x.temperatureC===25),'pure water temperature');
        water+=n;if(x.ownerId===c.heatOwnerId)heatSensibleJ+=x.massKg*4182*(x.temperatureC-25);
      }
    }
  }
  check(productNg<=capacity&&solutionCount===s.revision&&[heatSensibleJ,referenceJ,excessJ].every(Number.isFinite),'product capacity/history/heat');
  const ownerIds=new Set<string>(),lookupIds=new Set<number>();
  for(const o of b.owners){
    check(typeof o.ownerId==='string'&&o.ownerId.trim()&&!ownerIds.has(o.ownerId),'duplicate/invalid owner query');
    ownerIds.add(o.ownerId);equal(o.samples,s.samples.filter(x=>x.ownerId===o.ownerId),'owner index mismatch');
  }
  for(const l of b.lookups){
    check(int(l.sampleId)&&!lookupIds.has(l.sampleId),'duplicate/invalid sample query');lookupIds.add(l.sampleId);
    equal(l.sample,records.get(l.sampleId)??null,'sample lookup mismatch');
  }
  check(registered.every(o=>ownerIds.has(o))&&lookupIds.has(s.nextSampleId),'missing registered owner/cursor query');
  for(const x of s.samples)check(ownerIds.has(x.ownerId)&&lookupIds.has(x.sampleId),'missing live index query');
  return {s,c,records,ownerIds,lookupIds,sucrose,water,productNg,dissolvedNg,heatSensibleJ,referenceJ,excessJ};
}
function retainQueries(b:ReturnType<typeof inspect>,a:ReturnType<typeof inspect>){
  for(const o of b.ownerIds)check(a.ownerIds.has(o),'missing prior owner query');
  for(const id of b.lookupIds)check(a.lookupIds.has(id),'missing prior ID query');
}
/** Observed failure, exact public state and query coverage. Does not assert a
 * rejection reason independently or claim private-state/crash rollback. */
export function auditRejectedCandidateDissolution(before:Boundary,after:Boundary,error:unknown):void{
  check(error instanceof Error,'missing actual rejection');
  const b=inspect(before),a=inspect(after);retainQueries(b,a);equal(before,after,'rollback changed observed state');
}
function pure(x:CandidateExperimentSample|undefined,owner:string):PersistentSample{
  check(x&&!composite(x)&&x.ownerId===owner,'missing/unauthorized pure participant');return x;
}
function properties(d:bigint,w:bigint){
  const dissolvedSucroseNg=Number(d),solventWaterNg=Number(w),totalMassNg=Number(d+w),mass=totalMassNg/NG;
  const soluteMassFraction=dissolvedSucroseNg/totalMassNg,brix=100*soluteMassFraction;
  const specificHeatJPerKgK=4182-(29.7-4.61-.075*25)*brix;
  const densityKgPerM3=(1000+brix*(200+brix)/54)*(1-.036*5/135);
  const soluteMol=dissolvedSucroseNg/NG/.342297;
  return {kind:'binary-sucrose-water',phase:'solution',solventSpeciesId:'water-liquid',soluteSpeciesId:'sucrose-aqueous',
    solventWaterNg,dissolvedSucroseNg,totalMassNg,temperatureMilliC:25000,pressurePa:100000,soluteMassFraction,
    soluteToWaterMassRatio:dissolvedSucroseNg/solventWaterNg,soluteMol,molalityMolPerKgWater:soluteMol/(solventWaterNg/NG),
    specificHeatJPerKgK,heatCapacityJPerK:mass*specificHeatJPerKgK,densityKgPerM3,volumeM3:mass/densityKgPerM3,
    sensibleEnthalpyJ:0,saturationLimitNg:Number(w*2113n/1000n),atModeledSaturation:false,diluteEnergySupported:d*1000n<=w};
}
function energyTerms(d:bigint,w:bigint){
  const n=Number(d)/NG/.342297,m=n/(Number(w)/NG);
  const excessJPerMol=563.2*m-29.50*m*m;
  return {soluteMol:n,molalityMolPerKgWater:m,excessJPerMol,diluteReferenceJ:n*5850,excessEnthalpyJ:n*excessJPerMol};
}
function compareProperties(actual:unknown,expected:ReturnType<typeof properties>){
  check(actual!==null&&typeof actual==='object','missing solution descriptor');
  fields(actual,Object.keys(expected),'solution descriptor fields');
  const a=actual as Record<string,unknown>;
  for(const [k,v] of Object.entries(expected)){
    if(typeof v==='number'){check(typeof a[k]==='number','property type '+k);near(a[k] as number,v,'property '+k);}
    else equal(a[k],v,'property '+k);
  }
}
// Exact atom-mole numerators over a common integer denominator; no floating
// cancellation and no BigInt leakage into JSON experiment reports.
function atoms(s:bigint,w:bigint){return {C:12n*s*WATER,H:22n*s*WATER+2n*w*SUGAR,O:11n*s*WATER+w*SUGAR};}
function ledger(x:ReturnType<typeof inspect>){
  const n=atoms(x.sucrose,x.water),den=SUGAR*WATER;
  return {sucroseNg:x.sucrose.toString(),waterNg:x.water.toString(),totalMassNg:(x.sucrose+x.water).toString(),
    productMassNg:x.productNg.toString(),dissolvedSucroseNg:x.dissolvedNg.toString(),
    atomsMol:{C:Number(n.C)/Number(den),H:Number(n.H)/Number(den),O:Number(n.O)/Number(den)},
    heatSensibleJ:x.heatSensibleJ,referenceJ:x.referenceJ,excessJ:x.excessJ,totalCandidateJ:x.referenceJ+x.excessJ+x.heatSensibleJ};
}
/** Independent oracle. Expected mass, elemental and thermal quantities originate
 * in actual adjacent records and documented literals; receipt checked last. */
export function auditCandidateDissolution(before:Boundary,after:Boundary,q:CandidateDissolutionRequest,r:CandidateDissolutionReceipt){
  const b=inspect(before),a=inspect(after),c=b.c;
  retainQueries(b,a);equal(a.c,c,'configuration changed');fields(q,REQUEST,'request fields');
  check(q.kind==='dissolve-sucrose-candidate'&&q.referenceId===CONVENTION&&q.expectedRevision===b.s.revision,'request kind/revision');
  check(q.crystalOwnerId===c.crystalOwnerId&&q.solventOwnerId===c.solventOwnerId&&q.heatOwnerId===c.heatOwnerId&&q.productOwnerId===c.productOwnerId,'request authority');
  const selected=[q.crystalSampleId,q.solventSampleId,q.heatSampleId];
  check(selected.every(x=>int(x))&&new Set(selected).size===3,'aliased participants');
  const crystal=pure(b.records.get(q.crystalSampleId),c.crystalOwnerId),solvent=pure(b.records.get(q.solventSampleId),c.solventOwnerId),heat=pure(b.records.get(q.heatSampleId),c.heatOwnerId);
  const crystalNg=decode(crystal.massKg),w=decode(solvent.massKg),requested=ng(q.requestedDissolvedNg);
  check(requested<=crystalNg&&inDomain(requested,w)&&requested*1000n<=w*2113n,'exact selected aliquot/domain');
  const rawRem=a.records.get(crystal.sampleId),rem=rawRem?pure(rawRem,c.crystalOwnerId):null;
  const remNg=rem?decode(rem.massKg):0n,d=crystalNg-remNg;
  check(d>0n&&d===requested&&inDomain(d,w),'actual dissolution extent/concentration');
  if(rem){equal(rem,{...crystal,massKg:Number(remNg)/NG},'crystal remainder identity');
    check(crystal.massKg-Number(d)/NG===rem.massKg,'noncanonical crystal subtraction');
    check(Math.abs((crystal.massKg-rem.massKg)-Number(d)/NG)/(Number(d)/NG)<=1e-9,'crystal movement resolution');}
  check(!a.records.has(solvent.sampleId),'duplicated free solvent holding');
  const cooled=pure(a.records.get(heat.sampleId),c.heatOwnerId);
  equal(cooled,{...heat,temperatureC:cooled.temperatureC},'heat source identity/mass');
  check(cooled.temperatureC>=25&&cooled.temperatureC<heat.temperatureC,'actual source temperature endpoint');
  const id=b.s.nextSampleId,p=a.records.get(id);
  check(p&&composite(p),'missing newly allocated composite');
  equal(p,{version:2,kind:'binary-sucrose-water',model:MODEL,energyConvention:CONVENTION,sampleId:id,ownerId:c.productOwnerId,
    solventWaterNg:Number(w),dissolvedSucroseNg:Number(d),temperatureMilliC:25000,pressurePa:100000},'actual product components/identity/convention');
  check(a.s.revision===b.s.revision+1&&a.s.nextSampleId===id+1,'revision/allocation delta');
  const retired=rem?[solvent.sampleId]:[crystal.sampleId,solvent.sampleId];
  for(const x of b.s.samples)if(!selected.includes(x.sampleId))equal(a.records.get(x.sampleId),x,'unrelated sample changed/lost');
  for(const x of a.s.samples)check(b.records.has(x.sampleId)||x.sampleId===id,'unexpected new sample');
  for(const n of retired)check(a.lookupIds.has(n)&&!a.records.has(n),'retired ID not absent');
  check(a.s.samples.length===b.s.samples.length+1-retired.length,'live sample count');
  check(a.productNg-b.productNg===d+w&&a.dissolvedNg-b.dissolvedNg===d,'product capacity/component growth');
  const sugarResidual=a.sucrose-b.sucrose,waterResidual=a.water-b.water;
  check(sugarResidual===0n&&waterResidual===0n,'exact whole component conservation');
  const oldAtoms=atoms(b.sucrose,b.water),newAtoms=atoms(a.sucrose,a.water);
  const C=newAtoms.C-oldAtoms.C,H=newAtoms.H-oldAtoms.H,O=newAtoms.O-oldAtoms.O;
  check(C===0n&&H===0n&&O===0n,'exact elemental conservation');
  const props=properties(d,w),terms=energyTerms(d,w);
  const feedCrystalJ=Number(d)/NG*1240*(crystal.temperatureC-25),feedWaterJ=solvent.massKg*4182*(solvent.temperatureC-25);
  const feedJ=feedCrystalJ+feedWaterJ,productJ=props.heatCapacityJPerK*(p.temperatureMilliC/1000-25);
  const demand=terms.diluteReferenceJ+terms.excessEnthalpyJ+productJ-feedJ;
  const loss=heat.massKg*4182*(heat.temperatureC-cooled.temperatureC);
  check(demand>0&&loss>0&&demand<=heat.massKg*4182*(heat.temperatureC-25),'finite physical heat capacity');
  near(loss,demand,'actual candidate reference plus excess heat settlement');
  // Other reference constants and omission of the excess are not equivalent.
  const legacy=props.soluteMol*2060,local=props.soluteMol*6140;
  // Check receipt after physical reconstruction, including nested planner flags.
  equal(r.solution,p,'receipt composite');equal(r.createdIds,[id],'receipt allocation');equal(r.retiredIds,retired,'receipt retirement');
  equal(r.crystalBefore,crystal,'receipt crystal before');equal(r.crystalAfter,rem,'receipt crystal after');
  equal(r.solventBefore,solvent,'receipt solvent');equal(r.heatBefore,heat,'receipt heat before');equal(r.heatAfter,cooled,'receipt heat after');
  check(r.revision===a.s.revision,'receipt revision');equal(r.componentResidualNg,{sucrose:0,water:0},'receipt component residual');
  equal(r.remainingKg,Number(remNg)/NG,'receipt remainder kg');equal(r.finalHeatTemperatureC,cooled.temperatureC,'receipt temperature');
  near(r.requiredJ,demand,'receipt required J');near(r.actualDemandJ,demand,'receipt demand');near(r.actualHeatLossJ,loss,'receipt loss');
  near(r.candidateEnergyResidualJ,loss-demand,'receipt energy residual',demand);
  near(r.actualFeedSensibleJ,feedJ,'receipt feed sensible');near(r.actualProductSensibleJ,productJ,'receipt product sensible');
  near(r.actualDiluteReferenceJ,terms.diluteReferenceJ,'receipt dilute reference');near(r.actualExcessEnthalpyJ,terms.excessEnthalpyJ,'receipt excess');
  compareProperties(r.properties,props);
  const expectedPlan={referenceId:CONVENTION,kind:'conditional-binary-budget',solventWaterNg:Number(w),
    dissolvedSucroseNg:Number(d),totalMassNg:Number(d+w),...terms,
    crystalSensibleJ:feedCrystalJ,waterSensibleJ:feedWaterJ,initialSensibleJ:feedJ,finalSensibleJ:productJ,
    requiredHeatIntoSystemJ:demand,temperatureMilliC:25000,pressurePa:100000,productionCompatible:false,executable:false};
  fields(r.plan,Object.keys(expectedPlan),'receipt candidate budget fields');
  for(const [k,v] of Object.entries(expectedPlan)){
    const value=r.plan[k as keyof typeof expectedPlan];
    if(typeof v==='number'){check(typeof value==='number','candidate budget term type '+k);near(value,v,'candidate budget '+k);}
    else equal(value,v,'candidate budget '+k);
  }
  return {before:ledger(b),after:ledger(a),consumedCrystalNg:Number(d),consumedSolventNg:Number(w),remainingCrystalNg:Number(remNg),
    compositeMassNg:Number(d+w),componentResidualNg:{sucrose:sugarResidual.toString(),water:waterResidual.toString()},
    totalMassResidualNg:(sugarResidual+waterResidual).toString(),
    exactElementResidualNumerators:{C:C.toString(),H:H.toString(),O:O.toString()},elementDenominator:(SUGAR*WATER).toString(),
    elementalResidualMol:{C:Number(C)/Number(SUGAR*WATER),H:Number(H)/Number(SUGAR*WATER),O:Number(O)/Number(SUGAR*WATER)},
    referenceConvention:CONVENTION,referenceJPerMol:5850,heatSourceMassKg:heat.massKg,heatBeforeC:heat.temperatureC,heatAfterC:cooled.temperatureC,
    candidateDemandJ:demand,actualHeatLossJ:loss,candidateEnergyResidualJ:loss-demand,legacyAlternativeJ:legacy,localAlternativeJ:local,
    ...terms,feedSensibleJ:feedJ,productSensibleJ:productJ,
    properties:props,createdIds:[id],retiredIds:retired,revision:a.s.revision,nextSampleId:a.s.nextSampleId};
}
