/** Sprint 014: immutable prospective transaction and journal contract.
 * No PhysicalInventory instance, registration, reservation or publication. */
import type { PersistentSample } from '../inventory/index.js';
import { exactFields } from './physical-dissolution.js';
import { compositionRecord, describeComposition } from './compositional-reactions.js';
import type { AqueousComposition } from './compositional-reactions.js';
import { getSpecies } from './species.js';
import { getMaterial, validateSample } from '../materials/index.js';
import { transportKgToNg, transportSplitKg, validateTransportNg, isLegacyGridMassNg } from '../biology/metabolism/transport-mass.js';
import { compartmentOwnerId } from '../biology/metabolism/compartments.js';
import { describeDigestiveAccounting } from '../biology/metabolism/digestive-progression.js';
import { planBinary64DigestiveSettlement } from '../physics/digestive-thermal-settlement.js';
import { planVersionedCandidateBinary, CANDIDATE_REFERENCE_ID } from '../physics/reference-contract.js';
import type { ReferenceStamp } from '../physics/reference-contract.js';
import { describeSucroseSolution } from '../physics/solution.js';

const REFERENCE=Object.freeze({schemaVersion:1 as const,referenceId:CANDIDATE_REFERENCE_ID});
const MODEL='binary-sucrose-water-v1' as const;
export interface UnifiedComposite {
  readonly schemaVersion:1;
  readonly kind:'prospective-unified-digestive-composite';
  readonly sampleId:number;
  readonly ownerId:string;
  readonly propertyModel:typeof MODEL;
  readonly composition:AqueousComposition;
  readonly lineage:Readonly<{crystalId:number;solventId:number;donorId:number;formedAtRevision:number}>;
}
export type UnifiedHolding=PersistentSample|UnifiedComposite;
export interface UnifiedPolicy {
  readonly individualId:number;
  readonly donorOwnerId:string;
  readonly compositeCapacityNg:number;
  readonly combinedDigestiveCapacityNg:number;
  readonly crystallineFoodCapacityNg:number;
  readonly pureDigestiveCapacityNg:number;
  readonly pureAbsorbedCapacityNg:number;
  readonly bodyWaterCapacityNg:number;
  readonly totalWaterCapacityNg:number;
  readonly minimumFreeSolventNg:number;
  readonly minimumBodyWaterNg:number;
}
export interface UnifiedScope {
  readonly schemaVersion:2;
  readonly kind:'prospective-unified-digestive-scope';
  readonly lifecycleId:string;
  readonly revision:number;
  readonly nextSampleId:number;
  readonly policy:UnifiedPolicy;
  readonly samples:readonly UnifiedHolding[];
}
export interface UnifiedRequest {
  readonly kind:'propose-digestive-binary-formation';
  readonly lifecycleId:string;
  readonly expectedRevision:number;
  readonly expectedNextSampleId:number;
  readonly individualId:number;
  readonly reference:ReferenceStamp;
  readonly propertyModel:typeof MODEL;
  readonly crystalId:number;
  readonly solventId:number;
  readonly donorId:number;
  readonly selectedCrystalNg:number;
}
function int(n:number,min=1):number {
  if(!Number.isSafeInteger(n)||n<min)throw new RangeError('Invalid unified integer');
  return n;
}
function identity(s:string):void {
  if(typeof s!=='string'||!s||s.trim()!==s||s.length>256)throw new RangeError('Invalid lifecycle identity');
}
function roles(p:UnifiedPolicy) {
  const id=p.individualId;
  return {food:compartmentOwnerId(id,'digestive-food'),body:compartmentOwnerId(id,'body-water'),
    solvent:compartmentOwnerId(id,'digestive-solvent'),absorbed:compartmentOwnerId(id,'absorbed-nutrients'),
    product:compartmentOwnerId(id,'digestive-lumen'),donor:p.donorOwnerId};
}
function policyRecord(p:UnifiedPolicy):UnifiedPolicy {
  exactFields(p,['individualId','donorOwnerId','compositeCapacityNg','combinedDigestiveCapacityNg',
    'crystallineFoodCapacityNg','pureDigestiveCapacityNg','pureAbsorbedCapacityNg','bodyWaterCapacityNg','totalWaterCapacityNg',
    'minimumFreeSolventNg','minimumBodyWaterNg']);
  int(p.individualId);
  if(typeof p.donorOwnerId!=='string'||!/^prospective-heat:[a-zA-Z0-9_-]+$/.test(p.donorOwnerId))
    throw new RangeError('No authorized prospective donor owner');
  for(const n of [p.compositeCapacityNg,p.combinedDigestiveCapacityNg,p.crystallineFoodCapacityNg,
    p.pureDigestiveCapacityNg,p.pureAbsorbedCapacityNg,p.bodyWaterCapacityNg,p.totalWaterCapacityNg,p.minimumFreeSolventNg,p.minimumBodyWaterNg])
    validateTransportNg(n);
  if(p.compositeCapacityNg>p.combinedDigestiveCapacityNg||p.crystallineFoodCapacityNg>p.combinedDigestiveCapacityNg||
    p.pureDigestiveCapacityNg>p.combinedDigestiveCapacityNg||p.minimumFreeSolventNg>p.pureDigestiveCapacityNg||
    p.minimumBodyWaterNg>p.bodyWaterCapacityNg||p.bodyWaterCapacityNg>p.totalWaterCapacityNg||
    p.pureDigestiveCapacityNg>p.totalWaterCapacityNg||p.pureAbsorbedCapacityNg>p.totalWaterCapacityNg||
    !isLegacyGridMassNg(p.bodyWaterCapacityNg)||!isLegacyGridMassNg(p.crystallineFoodCapacityNg))throw new RangeError('Inconsistent unified capacity');
  return Object.freeze({...p});
}
function composite(h:UnifiedHolding):h is UnifiedComposite {return 'kind' in h;}
function binary(c:AqueousComposition) {
  const x=compositionRecord(c),m=x.componentsNg;
  if(m['sucrose-aqueous']<=0||m['glucose-aqueous']!==0||m['fructose-aqueous']!==0||
    !isLegacyGridMassNg(m['sucrose-aqueous']))throw new RangeError('Unsupported physical binary composition');
  const {budget}=planVersionedCandidateBinary(x.reference,{kind:'pure-crystal-plus-pure-water',
    crystalNg:m['sucrose-aqueous'],solventWaterNg:m['water-liquid'],crystalTemperatureMilliC:25000,
    waterTemperatureMilliC:25000,finalTemperatureMilliC:25000,pressurePa:100000});
  const properties=describeSucroseSolution({solventWaterNg:m['water-liquid'],dissolvedSucroseNg:m['sucrose-aqueous'],
    temperatureMilliC:25000,pressurePa:100000});
  if(budget.executable!==false||budget.productionCompatible!==false||budget.totalMassNg!==properties.totalMassNg||
    budget.initialSensibleJ!==0||budget.finalSensibleJ!==0||properties.sensibleEnthalpyJ!==0||
    !Number.isFinite(budget.requiredHeatIntoSystemJ)||budget.requiredHeatIntoSystemJ<=0||
    !Number.isFinite(properties.heatCapacityJPerK)||properties.heatCapacityJPerK<=0||
    !Number.isFinite(properties.densityKgPerM3)||properties.densityKgPerM3<=0)
    throw new RangeError('Unsupported binary reference or property model');
  return {composition:x,budget,properties};
}
function record(h:UnifiedHolding,p:UnifiedPolicy,revision:number):UnifiedHolding {
  int(h.sampleId);const r=roles(p);
  if(composite(h)){
    exactFields(h,['schemaVersion','kind','sampleId','ownerId','propertyModel','composition','lineage']);
    if(h.schemaVersion!==1||h.kind!=='prospective-unified-digestive-composite'||h.ownerId!==r.product||h.propertyModel!==MODEL)
      throw new RangeError('Unsupported unified composite identity');
    exactFields(h.lineage,['crystalId','solventId','donorId','formedAtRevision']);
    const l=h.lineage,ids=[l.crystalId,l.solventId,l.donorId];
    if(ids.some(n=>int(n)>=h.sampleId)||new Set(ids).size!==3||int(l.formedAtRevision)>revision)
      throw new RangeError('Invalid unified lineage');
    return Object.freeze({...h,composition:binary(h.composition).composition,lineage:Object.freeze({...l})});
  }
  exactFields(h,['sampleId','ownerId','materialId','massKg','temperatureC','phase']);
  if(![r.food,r.body,r.solvent,r.absorbed,r.donor].includes(h.ownerId))throw new RangeError('Unknown unified pure owner');
  const food=h.ownerId===r.food,donor=h.ownerId===r.donor;
  if(h.materialId!==(food?'sucrose':'water')||h.phase!==(food?'solid':'liquid'))
    throw new RangeError('Unsupported unified pure material');
  validateSample(h);
  const ng=validateTransportNg(transportKgToNg(h.massKg),1);
  if((food||h.ownerId===r.body)&&!isLegacyGridMassNg(ng))throw new RangeError('Non-grid legacy holding');
  if(donor&&(h.temperatureC<25||h.temperatureC>30))throw new RangeError('Unsupported donor temperature');
  // Unselected retained feeds may be at other temperatures; formation rejects them.
  return Object.freeze({...h});
}
function totals(s:UnifiedScope) {
  const r=roles(s.policy),p=s.policy;let body=0n,free=0n,absorbed=0n,crystal=0n,donor=0n;
  const lumen:AqueousComposition[]=[];
  for(const h of s.samples)if(composite(h))lumen.push(h.composition);else {
    const n=BigInt(transportKgToNg(h.massKg));
    if(h.ownerId===r.food)crystal+=n;else if(h.ownerId===r.body)body+=n;
    else if(h.ownerId===r.solvent)free+=n;else if(h.ownerId===r.absorbed)absorbed+=n;else donor+=n;
  }
  const bounded=(n:bigint)=>validateTransportNg(Number(n));
  const biology=describeDigestiveAccounting({bodyWaterNg:bounded(body),pureDigestiveWaterNg:bounded(free),
    pureAbsorbedWaterNg:bounded(absorbed),crystallineFoodNg:bounded(crystal),lumen,
    totalWaterCapacityNg:p.totalWaterCapacityNg,combinedDigestiveCapacityNg:p.combinedDigestiveCapacityNg,
    crystallineFoodCapacityNg:p.crystallineFoodCapacityNg});
  if(biology.blockers.length||biology.lumenMassNg>p.compositeCapacityNg||free>BigInt(p.pureDigestiveCapacityNg)||
    absorbed>BigInt(p.pureAbsorbedCapacityNg)||body>BigInt(p.bodyWaterCapacityNg))throw new RangeError('Unified compartment capacity exceeded');
  return Object.freeze({...biology,bodyWaterNg:Number(body),freeWaterNg:Number(free),absorbedWaterNg:Number(absorbed),
    crystalNg:Number(crystal),donorWaterNg:donor.toString(),
    drinkHeadroomNg:Math.min(p.bodyWaterCapacityNg-Number(body),biology.waterHeadroomNg),
    feedHeadroomNg:Math.min(biology.crystallineHeadroomNg,biology.combinedHeadroomNg),
    provisionHeadroomNg:Math.min(p.pureDigestiveCapacityNg-Number(free),biology.combinedHeadroomNg),
    compositeHeadroomNg:p.compositeCapacityNg-biology.lumenMassNg});
}
export function validateUnifiedScope(s:UnifiedScope):UnifiedScope {
  exactFields(s,['schemaVersion','kind','lifecycleId','revision','nextSampleId','policy','samples']);
  if(s.schemaVersion!==2||s.kind!=='prospective-unified-digestive-scope'||!Array.isArray(s.samples))
    throw new RangeError('Unsupported prospective scope');
  identity(s.lifecycleId);int(s.revision,0);int(s.nextSampleId);
  const p=policyRecord(s.policy),samples=s.samples.map(h=>record(h,p,s.revision)).sort((a,b)=>a.sampleId-b.sampleId);
  const ids=new Map(samples.map(h=>[h.sampleId,h]));
  if(ids.size!==samples.length||samples.some(h=>h.sampleId>=s.nextSampleId))
    throw new RangeError('Duplicate or unallocated unified sample');
  const retired=new Set<number>(),historicRoles=new Map<number,string>();const r=roles(p);let lastRevision=0;
  for(const h of samples)if(composite(h)){
    const l=h.lineage;
    if(l.formedAtRevision<=lastRevision||retired.has(l.solventId)||ids.has(l.solventId))
      throw new RangeError('Inconsistent formation history or solvent retirement');
    lastRevision=l.formedAtRevision;retired.add(l.solventId);
    for(const [id,owner] of [[l.crystalId,r.food],[l.solventId,r.solvent],[l.donorId,r.donor]] as const){
      const live=ids.get(id),previous=historicRoles.get(id);
      if((previous!==undefined&&previous!==owner)||(live&&(composite(live)||live.ownerId!==owner)))
        throw new RangeError('Conflicting historical participant role');
      historicRoles.set(id,owner);
    }
  }
  const out=Object.freeze({...s,policy:p,samples:Object.freeze(samples)});totals(out);return out;
}
export function describeUnifiedScope(s:UnifiedScope){return totals(validateUnifiedScope(s));}
/** Exact rational atom ledger across scoped records. Phase changes do not alter
 * atoms; solid identity independently checked against the aqueous registry. */
function ledger(s:UnifiedScope) {
  const solid=getSpecies('sucrose-solid'),aq=getSpecies('sucrose-aqueous'),w=getSpecies('water-liquid');
  if(solid.phase!=='solid'||solid.molarMassMgPerMol!==aq.molarMassMgPerMol||
    (['C','H','O'] as const).some(e=>solid.atoms[e]!==aq.atoms[e]))throw new RangeError('Crystal identity mismatch');
  const den=BigInt(w.molarMassMgPerMol)*BigInt(solid.molarMassMgPerMol)*1000000n;
  let mass=0n,C=0n,H=0n,O=0n;
  function add(n:bigint,species:typeof solid){
    const scale=n*(den/(BigInt(species.molarMassMgPerMol)*1000000n));
    mass+=n;C+=scale*BigInt(species.atoms.C);H+=scale*BigInt(species.atoms.H);O+=scale*BigInt(species.atoms.O);
  }
  for(const h of s.samples)if(composite(h)){
    const m=h.composition.componentsNg;add(BigInt(m['water-liquid']),w);add(BigInt(m['sucrose-aqueous']),aq);
  }else add(BigInt(transportKgToNg(h.massKg)),h.materialId==='sucrose'?solid:w);
  return Object.freeze({massNg:mass.toString(),denominator:den.toString(),C:C.toString(),H:H.toString(),O:O.toString()});
}
function pure(s:UnifiedScope,id:number,owner:string):PersistentSample {
  const h=s.samples.find(x=>x.sampleId===id);
  if(!h||composite(h)||h.ownerId!==owner)throw new RangeError('Wrong unified participant or owner');
  return h;
}
function exactMatch(a:unknown,b:unknown):boolean {
  if(a===b)return true;
  if(!a||!b||typeof a!=='object'||typeof b!=='object'||Array.isArray(a)!==Array.isArray(b))return false;
  const x=a as Record<string,unknown>,y=b as Record<string,unknown>,keys=Object.keys(x);
  return keys.length===Object.keys(y).length&&keys.every(k=>Object.hasOwn(y,k)&&exactMatch(x[k],y[k]));
}
function requestRecord(q:UnifiedRequest):UnifiedRequest {
  exactFields(q,['kind','lifecycleId','expectedRevision','expectedNextSampleId','individualId','reference','propertyModel',
    'crystalId','solventId','donorId','selectedCrystalNg']);
  identity(q.lifecycleId);int(q.expectedRevision,0);int(q.expectedNextSampleId);int(q.individualId);
  if(q.kind!=='propose-digestive-binary-formation'||q.propertyModel!==MODEL||!exactMatch(q.reference,REFERENCE))
    throw new RangeError('Incompatible unified request reference/model');
  const ids=[q.crystalId,q.solventId,q.donorId];ids.forEach(n=>int(n));
  if(new Set(ids).size!==3)throw new RangeError('Aliased unified participants');
  if(!isLegacyGridMassNg(validateTransportNg(q.selectedCrystalNg,1)))throw new RangeError('Non-grid crystal aliquot');
  return Object.freeze({...q,reference:REFERENCE});
}
/** Stage only, with an explicitly noncommitted replay witness. */
export function proposeUnifiedFormation(input:UnifiedScope,request:UnifiedRequest){
  const before=validateUnifiedScope(input),q=requestRecord(request),r=roles(before.policy);
  if(q.lifecycleId!==before.lifecycleId||q.expectedRevision!==before.revision||
    q.expectedNextSampleId!==before.nextSampleId||q.individualId!==before.policy.individualId)
    throw new RangeError('Stale unified lifecycle, revision, cursor or individual');
  const revision=int(before.revision+1),nextSampleId=int(before.nextSampleId+1);
  const crystal=pure(before,q.crystalId,r.food),solvent=pure(before,q.solventId,r.solvent),donor=pure(before,q.donorId,r.donor);
  const c=transportKgToNg(crystal.massKg),w=transportKgToNg(solvent.massKg);
  if(q.selectedCrystalNg>c)throw new RangeError('Crystal overdraw');
  const remainderKg=q.selectedCrystalNg===c?0:crystal.massKg-transportSplitKg(crystal.massKg,q.selectedCrystalNg);
  if(transportKgToNg(remainderKg)!==c-q.selectedCrystalNg)throw new RangeError('Noncanonical crystal remainder');
  // Keep actual binary64 Celsius, including the previous projected endpoint.
  const thermal=planBinary64DigestiveSettlement({reference:q.reference,crystal,solvent,donor,
    selectedCrystalNg:q.selectedCrystalNg});
  const product:UnifiedComposite={schemaVersion:1,kind:'prospective-unified-digestive-composite',
    sampleId:before.nextSampleId,ownerId:r.product,propertyModel:MODEL,
    composition:compositionRecord({version:1,kind:'aqueous-carbohydrate-composition-proposal',phase:'liquid-solution',
      reference:q.reference,temperatureMilliC:25000,pressurePa:100000,componentsNg:{
        'water-liquid':w,'sucrose-aqueous':q.selectedCrystalNg,'glucose-aqueous':0,'fructose-aqueous':0}}),
    lineage:{crystalId:q.crystalId,solventId:q.solventId,donorId:q.donorId,formedAtRevision:revision}};
  const touched=[q.crystalId,q.solventId,q.donorId],records=before.samples.filter(h=>!touched.includes(h.sampleId));
  if(remainderKg>0)records.push({...crystal,massKg:remainderKg});
  records.push({...donor,temperatureC:thermal.donorAfterC},product);
  const after=validateUnifiedScope({...before,revision,nextSampleId,samples:records});
  const a=totals(before),b=totals(after);
  if(b.freeWaterNg<before.policy.minimumFreeSolventNg||b.bodyWaterNg<before.policy.minimumBodyWaterNg)
    throw new RangeError('Unified retained water reserve breached');
  if(a.retainedWaterNg!==b.retainedWaterNg||a.retainedFoodMatterNg!==b.retainedFoodMatterNg||
    a.combinedDigestiveNg!==b.combinedDigestiveNg||a.donorWaterNg!==b.donorWaterNg)
    throw new RangeError('Unified compartment conservation failed');
  const initial=ledger(before),final=ledger(after);
  if(!exactMatch(initial,final))throw new RangeError('Unified elemental conservation failed');
  const actual=after.samples.find(h=>h.sampleId===product.sampleId);
  if(!actual||!composite(actual))throw new RangeError('Missing prospective successor');
  const cooled=pure(after,q.donorId,r.donor);
  const loss=cooled.massKg*getMaterial('water').specificHeatJPerKgK*(donor.temperatureC-cooled.temperatureC);
  const demand=binary(actual.composition).budget.requiredHeatIntoSystemJ;
  if(demand!==thermal.budget.requiredHeatIntoSystemJ||!Number.isFinite(loss)||loss<=0||
    Math.abs(loss-demand)>64*Number.EPSILON*Math.max(loss,demand)||
    !exactMatch({...cooled,temperatureC:donor.temperatureC},donor))
    throw new RangeError('Unified reconstructed heat mismatch');
  const witness=Object.freeze({schemaVersion:1 as const,kind:'prospective-unified-formation-witness' as const,
    request:q,policy:before.policy,proposedRevision:revision,proposedNextSampleId:nextSampleId,
    before:Object.freeze(before.samples.filter(h=>touched.includes(h.sampleId))),
    after:Object.freeze(after.samples.filter(h=>touched.includes(h.sampleId)||h.sampleId===product.sampleId)),
    createdIds:Object.freeze([product.sampleId]),retiredIds:Object.freeze(remainderKg>0?[solvent.sampleId]:[crystal.sampleId,solvent.sampleId]),
    ledger:initial,heat:Object.freeze({modelId:thermal.modelId,requiredJ:demand,projectedLossJ:loss,residualJ:loss-demand,
      donorSampleId:thermal.donorSampleId,donorMassNg:thermal.donorMassNg,donorCapacityJPerK:thermal.donorCapacityJPerK,
      donorBeforeC:thermal.donorBeforeC,donorAfterC:thermal.donorAfterC,availableBeforeJ:thermal.availableBeforeJ,
      availableAfterJ:thermal.availableAfterJ,referenceDissolutionJ:thermal.referenceDissolutionJ,
      finiteExcessJ:thermal.finiteExcessJ,selectedSystemMassNg:thermal.selectedSystemMassNg}),
    executable:false as const,committedRevision:null,authorizedHeatJ:null,metabolicEnergyCreditedJ:0 as const});
  return Object.freeze({before,after,witness,composition:describeComposition(actual.composition),executable:false as const});
}
export type FormationWitness=ReturnType<typeof proposeUnifiedFormation>['witness'];
/** Replay a hypothetical witness against an independently supplied checkpoint.
 * Not a committed event, production journal or receipt application mechanism. */
export function verifyUnifiedWitness(checkpoint:UnifiedScope,witness:FormationWitness):UnifiedScope {
  const plan=proposeUnifiedFormation(checkpoint,witness.request);
  if(!exactMatch(plan.witness,witness))throw new RangeError('Prospective witness mismatch');
  return plan.after;
}
