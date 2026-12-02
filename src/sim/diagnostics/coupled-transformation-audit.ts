/** Independent observer for the version-1, coupled graphite and water transaction.
 * No production planner, material helpers or mutation authority imported. */
import type { PhysicalInventory, InventorySnapshot, PersistentSample, CoupledCarbonOxidationReceipt } from '../inventory/index.js';
import type { CoupledCarbonOxidationRequest } from '../chemistry/coupled-oxidation.js';

type Boundary = {
  readonly inventory: InventorySnapshot;
  readonly owners: readonly { ownerId: string; samples: readonly PersistentSample[] }[];
  readonly lookups: readonly { sampleId: number; sample: PersistentSample | null }[];
};
export type CoupledBoundary = Boundary;
const properties = {
  graphite: ['solid',710], oxygen: ['gas',918], 'carbon-dioxide': ['gas',844],
  wood: ['solid',1700], stone: ['solid',790], water: ['liquid',4182],
  charcoal: ['solid',1000], ash: ['solid',800], sucrose: ['solid',1240],
} as const;
function check(ok: unknown, label: string): asserts ok {
  if (!ok) throw new Error('Coupled audit: '+label);
}
function equal(a: unknown,b: unknown,label: string): void {
  function same(x: unknown,y: unknown): boolean {
    if (Object.is(x,y)) return true;
    if (typeof x !== 'object' || x === null || typeof y !== 'object' || y === null ||
        Array.isArray(x) !== Array.isArray(y)) return false;
    const xx=x as Record<string,unknown>, yy=y as Record<string,unknown>;
    const keys=Object.keys(xx).sort(), other=Object.keys(yy).sort();
    return keys.length===other.length && keys.every((k,i)=>k===other[i] && same(xx[k],yy[k]));
  }
  check(same(a,b),label);
}
function near(a: number,b: number,label: string,scale=Math.max(Math.abs(a),Math.abs(b))): void {
  check(Number.isFinite(a)&&Number.isFinite(b)&&Number.isFinite(scale)&&Math.abs(a-b)<=64*Number.EPSILON*scale,label);
}
const integer=(v:number,min:number)=>Number.isSafeInteger(v)&&v>=min;
const positive=(v:number)=>Number.isFinite(v)&&v>0;
function copy<T>(v:T):T { return JSON.parse(JSON.stringify(v)) as T; }
/** Capture actual public owner and ID views, not projections of snapshot records.
 * Pass extra registered owners and previous IDs to cover emptied/retired views. */
export function captureCoupledBoundary(inventory:PhysicalInventory, owners:readonly string[]=[], ids:readonly number[]=[]):Boundary {
  const s=inventory.snapshot(), a=s.referenceChemistry;
  const ownerIds=[...new Set([...owners,...s.samples.map(x=>x.ownerId),...(a?[a.graphiteOwnerId,a.oxygenOwnerId,a.productOwnerId,...(a.thermalOwnerId?[a.thermalOwnerId]:[])]:[])])].sort();
  const sampleIds=[...new Set([...ids,...s.samples.map(x=>x.sampleId),s.nextSampleId])].sort((x,y)=>x-y);
  return copy({inventory:s,owners:ownerIds.map(ownerId=>({ownerId,samples:inventory.forOwner(ownerId)})),
    lookups:sampleIds.map(sampleId=>({sampleId,sample:inventory.get(sampleId)??null}))});
}
function inspect(b:Boundary) {
  const s=b.inventory, a=s.referenceChemistry;
  check(s.version===1&&integer(s.revision,0)&&integer(s.nextSampleId,1),'inventory version/revision/cursor');
  const records=new Map<number,PersistentSample>();
  let prev=0;
  for(const x of s.samples) {
    check(integer(x.sampleId,1)&&x.sampleId>prev&&x.sampleId<s.nextSampleId,'sample ordering/identity');
    check(typeof x.ownerId==='string'&&x.ownerId.trim()&&Object.hasOwn(properties,x.materialId),'owner/material');
    check(x.phase===properties[x.materialId][0]&&positive(x.massKg)&&Number.isFinite(x.temperatureC)&&x.temperatureC>=-273.15,'sample phase/mass/temperature');
    records.set(x.sampleId,x);prev=x.sampleId;
  }
  const owners=new Set<string>(), ids=new Set<number>();
  for(const o of b.owners) {
    check(typeof o.ownerId==='string'&&o.ownerId.trim()&&!owners.has(o.ownerId),'duplicate/invalid owner view');
    owners.add(o.ownerId);equal(o.samples,s.samples.filter(x=>x.ownerId===o.ownerId),'owner index mismatch');
  }
  for(const x of b.lookups) {
    check(integer(x.sampleId,1)&&!ids.has(x.sampleId),'duplicate/invalid lookup');
    ids.add(x.sampleId);equal(x.sample,records.get(x.sampleId)??null,'ID lookup mismatch');
  }
  for(const x of s.samples) check(owners.has(x.ownerId)&&ids.has(x.sampleId),'missing live index evidence');
  check(ids.has(s.nextSampleId),'missing allocation cursor lookup');
  if(a) {
    const names=[a.graphiteOwnerId,a.oxygenOwnerId,a.productOwnerId,a.heatAccountId,...(a.thermalOwnerId===undefined?[]:[a.thermalOwnerId])];
    check(names.every(x=>typeof x==='string'&&/^chemistry:[a-zA-Z0-9_-]+$/.test(x))&&new Set(names).size===names.length,'registered chemistry authority');
    check(names.filter(x=>x!==a.heatAccountId).every(x=>owners.has(x)),'missing registered owner view');
    check(a.referencePressurePa===100000&&positive(a.capacityJ)&&Number.isFinite(a.receivedJ)&&a.receivedJ>=0&&a.receivedJ<=a.capacityJ&&(s.revision!==0||a.receivedJ===0),'reference account');
  }
  return {s,a,records,owners,ids};
}
/** Rejections must be real observed exceptions. Equal complete captured public
 * state proves rollback of those observations, not private inaccessible state. */
export function auditRejectedCoupled(before:Boundary,after:Boundary,error:unknown):void {
  check(error instanceof Error,'missing observed rejection');
  inspect(before);inspect(after);equal(before,after,'rejected transaction changed boundary');
}
function energy(x:PersistentSample):number {
  return x.massKg*properties[x.materialId][1]*(x.temperatureC+273.15);
}
function totals(samples:readonly PersistentSample[]) {
  const massByMaterial:Record<string,number>={};
  let massKg=0,C=0,H=0,O=0,formationJ=0,waterSensibleJ=0;
  for(const x of samples) {
    massKg+=x.massKg;massByMaterial[x.materialId]=(massByMaterial[x.materialId]??0)+x.massKg;
    // Count pure water atoms explicitly; other materials cancel record-for-record.
    if(x.materialId==='water') { const n=x.massKg/.018015; H+=2*n; O+=n; waterSensibleJ+=x.massKg*4182*(x.temperatureC-25); }
    if(x.materialId==='graphite') C+=x.massKg/.012011;
    if(x.materialId==='oxygen') O+=2*x.massKg/.031998;
    if(x.materialId==='carbon-dioxide') {
      const n=x.massKg/.044009;C+=n;O+=2*n;formationJ-=393510*n;
    }
  }
  check([massKg,C,H,O,formationJ,waterSensibleJ,...Object.values(massByMaterial)].every(Number.isFinite),'nonfinite ledger');
  return {massKg,massByMaterial,elementsMol:{C,H,O},formationJ,waterSensibleJ};
}
/** Independently reconstruct the only supported reaction from actual record
 * differences. Receipts are evidence checked AFTER all physical checks. */
export function auditCoupledTransformation(before:Boundary,after:Boundary,q:CoupledCarbonOxidationRequest,r:CoupledCarbonOxidationReceipt) {
  const b=inspect(before), a=inspect(after);
  check(b.a&&a.a,'reference mode required');
  const account=b.a, next=a.a;
  check(account.thermalOwnerId!==undefined && typeof q.allowReferenceHeat==='boolean' && Array.isArray(q.thermalParticipants) && q.thermalParticipants.length>=1 && q.thermalParticipants.length<=16,'coupling authority/participant count');
  check(q.kind==='coupled-carbon-oxidation'&&q.expectedRevision===b.s.revision&&positive(q.requestedExtentMol),'request kind/revision/extent');
  check(q.graphiteOwnerId===account.graphiteOwnerId&&q.oxygenOwnerId===account.oxygenOwnerId&&q.productOwnerId===account.productOwnerId&&q.heatAccountId===account.heatAccountId,'request authority');
  equal({...next,receivedJ:account.receivedJ},account,'account metadata changed');
  check(a.s.revision===b.s.revision+1&&a.s.nextSampleId===b.s.nextSampleId+1,'revision/allocation delta');
  check(q.graphiteSampleId!==q.oxygenSampleId,'aliased reactants');
  const c=b.records.get(q.graphiteSampleId), o=b.records.get(q.oxygenSampleId);
  check(c&&o&&c.materialId==='graphite'&&o.materialId==='oxygen'&&c.ownerId===account.graphiteOwnerId&&o.ownerId===account.oxygenOwnerId&&c.temperatureC===25&&o.temperatureC===25,'reactant identity/authority/reference temperature');
  const id=b.s.nextSampleId, p=a.records.get(id);
  check(p&&p.materialId==='carbon-dioxide'&&p.phase==='gas'&&p.ownerId===account.productOwnerId&&p.temperatureC===25,'product identity/reference temperature');
  const inputs=[c,o], masses=[.012011,.031998], species=['carbon-graphite','oxygen'] as const;
  const available=[c.massKg/.012011,o.massKg/.031998];
  const maximum=Math.min(...available), expected=Math.min(q.requestedExtentMol,maximum);
  check(positive(expected),'finite extent');
  const retired:number[]=[];
  const movements=inputs.map((x,i)=>{
    const rem=a.records.get(x.sampleId), remainingMassKg=rem?.massKg??0;
    if(rem) equal(rem,{...x,massKg:remainingMassKg},'remainder identity changed');
    else retired.push(x.sampleId);
    check(a.ids.has(x.sampleId),'missing input/retired lookup');
    const consumedMassKg=x.massKg-remainingMassKg;
    check(positive(consumedMassKg)&&consumedMassKg<=x.massKg,'finite input consumption');
    near(consumedMassKg/masses[i]!,expected,'input extent');
    return {sampleId:x.sampleId,ownerId:x.ownerId,materialId:x.materialId,beforeMassKg:x.massKg,consumedMassKg,remainingMassKg};
  });
  const touched=new Set(inputs.map(x=>x.sampleId));
  const thermal=[...q.thermalParticipants].sort((x,y)=>x.sampleId-y.sampleId).map(t=>{
    check(integer(t.sampleId,1)&&!touched.has(t.sampleId),'duplicate or reacting thermal ID');
    touched.add(t.sampleId);
    const w=b.records.get(t.sampleId), h=a.records.get(t.sampleId);
    check(w&&h&&w.materialId==='water'&&w.phase==='liquid'&&w.ownerId===account.thermalOwnerId&&t.ownerId===w.ownerId,'thermal identity/authority');
    check(w.temperatureC>=20&&w.temperatureC<=30&&Number.isFinite(t.finalTemperatureC)&&t.finalTemperatureC>w.temperatureC&&t.finalTemperatureC<=30,'thermal endpoint range');
    equal(h,{...w,temperatureC:t.finalTemperatureC},'actual water endpoint/identity');
    const capacity=w.massKg*4182, gain=capacity*(h.temperatureC-w.temperatureC);
    check(positive(capacity)&&positive(gain),'unrepresentable water gain');
    return {before:w,after:h,sensibleChangeJ:gain};
  });
  for(const x of b.s.samples) if(!touched.has(x.sampleId)) equal(a.records.get(x.sampleId),x,'unrelated sample changed or lost');
  for(const x of a.s.samples) check(b.records.has(x.sampleId)||x.sampleId===id,'unexpected new sample');
  for(const owner of b.owners) check(a.owners.has(owner),'missing prior owner view');
  check(a.s.samples.length===b.s.samples.length+1-retired.length,'live sample count');
  const extent=p.massKg/.044009, cm=movements[0]!.consumedMassKg, om=movements[1]!.consumedMassKg;
  near(extent,expected,'product extent');
  near(cm/.012011,extent,'reacted carbon');near(2*om/.031998,2*extent,'reacted oxygen');near(cm+om,p.massKg,'reacted mass');
  const old=totals(b.s.samples), current=totals(a.s.samples);
  near(old.massKg,current.massKg,'whole mass');
  for(const k of ['C','H','O'] as const) near(old.elementsMol[k],current.elementsMol[k],'whole '+k);
  const chemicalJ=-393510*extent, heatJ=next.receivedJ-account.receivedJ;
  const waterJ=thermal.reduce((sum,t)=>{
    const next=sum+t.sensibleChangeJ;
    check(Number.isFinite(next)&&next>sum&&next>=t.sensibleChangeJ&&(sum===0||next>t.sensibleChangeJ),'unresolved aggregate water gain');
    return next;
  },0);
  check(heatJ>=0 && (heatJ===0||q.allowReferenceHeat),'unauthorized heat credit/debit');
  near(waterJ+heatJ,-chemicalJ,'actual reference energy closure');
  near(heatJ,Math.max(0,-chemicalJ-waterJ),'actual heat account allocation',Math.max(heatJ,Math.abs(chemicalJ-waterJ)*Number.EPSILON,Math.abs(chemicalJ)*Number.EPSILON));
  near(current.waterSensibleJ-old.waterSensibleJ,waterJ,'whole water sensible change');
  // Compare total formation change against the reaction, with no unrelated
  // energy scale permitted to hide a lost account credit.
  near(current.formationJ-old.formationJ,chemicalJ,'formation change');
  const legacyJ=inputs.reduce((sum,x)=>sum+(a.records.get(x.sampleId)?energy(a.records.get(x.sampleId)!):0),0)+energy(p)-energy(c)-energy(o)+waterJ;
  // Receipt lineage and all material/energy evidence checked independently.
  equal(r.createdIds,[id],'receipt allocated IDs');equal(r.retiredIds,retired,'receipt retired IDs');
  equal(r.product,p,'receipt product');equal(r.nextAccount,next,'receipt account');
  check(r.revision===a.s.revision,'receipt revision');
  check(r.movements.length===2,'receipt movement count');
  movements.forEach((m,i)=>equal(r.movements[i],m,'receipt movement'));
  near(r.productMassKg,p.massKg,'receipt product mass');near(r.referenceHeatReceivedJ,heatJ,'receipt heat');
  near(r.legacySensibleEnergyChangeJ,legacyJ,'legacy sensible delta',energy(c)+energy(o)+thermal.reduce((sum,t)=>sum+energy(t.before),0));
  near(r.massResidualKg,(movements[0]!.remainingMassKg+movements[1]!.remainingMassKg+p.massKg)-(c.massKg+o.massKg),'receipt mass residual',c.massKg+o.massKg);
  near(r.elementResidualMol.C,extent-cm/.012011,'receipt carbon residual',extent);
  near(r.elementResidualMol.H,0,'receipt hydrogen residual');
  near(r.elementResidualMol.O,2*extent-2*om/.031998,'receipt oxygen residual',2*extent);
  const plan=r.plan;
  equal(plan.reaction,{id:'carbon-oxidation',reactants:[{speciesId:species[0],coefficient:1},{speciesId:species[1],coefficient:1}],products:[{speciesId:'carbon-dioxide',coefficient:1}],massMgPerMolExtent:44009,deltaEnthalpyJPerMolExtent:-393510},'receipt reaction identity');
  near(plan.requestedExtentMol,q.requestedExtentMol,'receipt request extent');near(plan.maximumExtentMol,maximum,'receipt maximum extent');near(plan.extentMol,extent,'receipt actual extent');
  equal(plan.limitingReactants,species.filter((_,i)=>available[i]===maximum),'receipt limiting reactants');
  check(plan.consumed.length===2&&plan.remaining.length===2&&plan.produced.length===1,'receipt species counts');
  for(let i=0;i<2;i++){
    const consumed=plan.consumed[i]!, rem=plan.remaining[i]!, m=movements[i]!;
    equal(consumed.speciesId,species[i],'receipt consumed identity');equal(rem.speciesId,species[i],'receipt remaining identity');
    near(consumed.massKg,m.consumedMassKg,'receipt consumed mass');near(consumed.amountMol,extent,'receipt consumed moles');
    near(rem.massKg,m.remainingMassKg,'receipt remaining mass',inputs[i]!.massKg);near(rem.amountMol,m.remainingMassKg/masses[i]!,'receipt remaining moles',available[i]!);
  }
  const prod=plan.produced[0]!;equal(prod.speciesId,'carbon-dioxide','receipt produced species');
  near(prod.amountMol,extent,'receipt product moles');near(prod.massKg,p.massKg,'receipt produced mass');
  near(plan.consumedMassKg,cm+om,'receipt consumed total');near(plan.producedMassKg,p.massKg,'receipt produced total');
  near(plan.chemicalEnthalpyChangeJ,chemicalJ,'receipt formation enthalpy');near(plan.referenceEnergyReleaseJ,-chemicalJ,'receipt release');near(plan.referenceEnergyRequiredJ,0,'receipt energy demand');
  // Both receipt representations are claims checked against observed endpoints.
  equal(r.thermalMovements.map(t=>({before:t.before,after:t.after})),thermal.map(t=>({before:t.before,after:t.after})),'receipt thermal lineage');
  thermal.forEach((t,i)=>near(r.thermalMovements[i]!.sensibleChangeJ,t.sensibleChangeJ,'receipt participant gain'));
  near(r.waterHeatingJ,waterJ,'receipt planned water gain');near(r.actualWaterHeatingJ,waterJ,'receipt actual water gain');
  near(r.referenceEnergyResidualJ,waterJ+heatJ+chemicalJ,'receipt reference residual',-chemicalJ);
  const budget=r.energyBudget;
  equal(budget.reference,{temperatureC:25,pressurePa:100000,convention:'constant-pressure-standard-formation-enthalpy'},'budget reference');
  equal(budget.reactionTemperatures,{reactantC:25,productC:25},'budget reaction temperatures');
  // Replanning the same extent may differ in requested extent only; all remaining
  // chemistry values are checked against the already independently audited plan.
  check(budget.chemistry!==null,'missing budget chemistry');
  equal(budget.chemistry,{...plan,requestedExtentMol:plan.extentMol},'budget chemistry lineage');
  const ordered=[...thermal].sort((x,y)=>('sample:'+x.before.sampleId)<('sample:'+y.before.sampleId)?-1:1);
  check(budget.thermal.length===ordered.length,'budget thermal count');
  const physical=(x:PersistentSample)=>({materialId:x.materialId,phase:x.phase,massKg:x.massKg,temperatureC:x.temperatureC});
  ordered.forEach((t,i)=>{
    const p=budget.thermal[i]!, capacity=t.before.massKg*4182;
    equal(p.id,'sample:'+t.before.sampleId,'budget thermal ID');
    equal(p.before,physical(t.before),'budget before endpoint');equal(p.after,physical(t.after),'budget after endpoint');
    near(p.heatCapacityJPerK,capacity,'budget water capacity');
    near(p.beforeSensibleJ,capacity*(t.before.temperatureC-25),'budget before sensible');
    near(p.afterSensibleJ,capacity*(t.after.temperatureC-25),'budget after sensible');
    near(p.sensibleChangeJ,t.sensibleChangeJ,'budget thermal gain');
  });
  check(budget.accounts.length===(heatJ===0?0:1),'budget account count');
  if(heatJ>0){
    const h=budget.accounts[0]!;
    equal({id:h.id,channel:h.channel,authorization:h.authorization,capacityJ:h.capacityJ,beforeJ:h.beforeJ,afterJ:h.afterJ},
      {id:account.heatAccountId,channel:'heat',authorization:'receive',capacityJ:account.capacityJ,beforeJ:account.receivedJ,afterJ:next.receivedJ},'budget account boundary');
    near(h.flowJ,-heatJ,'budget heat flow');near(h.realizedFlowJ,-heatJ,'budget realized flow');
  }
  const terms={formationBeforeJ:0,formationAfterJ:chemicalJ,chemicalChangeJ:chemicalJ,reactantSensibleJ:0,productSensibleJ:0,
    reactionSensibleChangeJ:0,thermalChangeJ:waterJ,sensibleChangeJ:waterJ,enthalpyChangeJ:chemicalJ+waterJ,
    inputEnergyJ:0,outputEnergyJ:heatJ,heatIntoSystemJ:-heatJ,mechanicalWorkIntoSystemJ:0,storageIntoSystemJ:0,
    netIntoSystemJ:-heatJ,realizedNonPVJ:-heatJ,residualJ:chemicalJ+waterJ+heatJ};
  for(const k of Object.keys(terms) as (keyof typeof terms)[]) {
    const expected=terms[k];
    near(budget[k],expected,'budget '+k,k==='residualJ'||k==='enthalpyChangeJ'?-chemicalJ:Math.abs(expected));
  }
  equal(budget.pvWorkBySystemJ,null,'unsupported PV work');equal(budget.internalEnergyChangeJ,null,'unsupported internal energy');
  return {before:old,after:current,extentMol:extent,maximumExtentMol:maximum,consumedKg:{graphite:cm,oxygen:om},producedKg:p.massKg,
    materialDeltaKg:{graphite:-cm,oxygen:-om,'carbon-dioxide':p.massKg},
    massResidualKg:current.massKg-old.massKg,elementResidualMol:{C:current.elementsMol.C-old.elementsMol.C,H:current.elementsMol.H-old.elementsMol.H,O:current.elementsMol.O-old.elementsMol.O},
    chemicalEnthalpyChangeJ:chemicalJ,reactionSensibleChangeJ:0,waterHeatingJ:waterJ,thermalMovements:thermal,referenceHeatAccountDeltaJ:heatJ,referenceResidualJ:chemicalJ+waterJ+heatJ,legacySensibleEnergyChangeJ:legacyJ,
    createdIds:[id],retiredIds:retired,revision:a.s.revision};
}
