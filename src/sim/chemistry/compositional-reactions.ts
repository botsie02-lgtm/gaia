/** Matter-only aqueous carbohydrate proposals. No physical inventory authority.
 * The candidate reference identifies the intended convention, not finite heat.
 * Import directly: do not introduce a runtime chemistry/Physics barrel cycle. */
import { getSpecies } from './species.js';
import { SUCROSE_HYDROLYSIS } from './carbohydrates.js';
import { CANDIDATE_REFERENCE_ID, assertReferenceCombination } from '../physics/reference-contract.js';
import type { ReferenceStamp } from '../physics/reference-contract.js';
import { validateTransportNg, transportNgToKg } from '../biology/metabolism/transport-mass.js';
import type { PhysicalInventory } from '../inventory/index.js';
import { describeCandidateSolution, isCandidateSolution } from './candidate-dissolution.js';
import type { CandidateSolutionSample } from './candidate-dissolution.js';
import { exactFields } from './physical-dissolution.js';

export const AQUEOUS_COMPONENTS=Object.freeze(['water-liquid','sucrose-aqueous',
  'glucose-aqueous','fructose-aqueous'] as const);
export type AqueousComponent=typeof AQUEOUS_COMPONENTS[number];
export type ComponentMassesNg=Readonly<Record<AqueousComponent,number>>;
export interface AqueousComposition {
  readonly version:1;
  readonly kind:'aqueous-carbohydrate-composition-proposal';
  readonly phase:'liquid-solution';
  readonly reference:ReferenceStamp;
  readonly temperatureMilliC:25000;
  readonly pressurePa:100000;
  readonly componentsNg:ComponentMassesNg;
}
export interface CompositionCapacity {
  /** Capacity for this proposed output, NOT proof of actual free owner capacity. */
  readonly totalMassNg:number;
  readonly componentMaxNg:ComponentMassesNg;
  readonly minimumRetainedWaterNg:number;
}
export interface ProspectiveSource {
  readonly inventoryLifecycleId:string;
  readonly expectedRevision:number;
  readonly sampleId:number;
  readonly ownerId:string;
}
export interface HydrolysisProposalRequest {
  readonly kind:'plan-aqueous-sucrose-hydrolysis';
  readonly reference:ReferenceStamp;
  readonly extentMicromol:number;
  readonly source:ProspectiveSource;
  readonly destinationOwnerId:string;
  readonly capacity:CompositionCapacity;
}
const ELEMENTS=Object.freeze(['C','H','O'] as const);
type Element=typeof ELEMENTS[number];
// Pin modeled species identity for this version. Use the merged registry,
// never a caller-supplied molecular weight or a pure-liquid sugar alias.
const IDENTITY=Object.freeze({
  'water-liquid':Object.freeze({mass:18015,phase:'liquid',C:0,H:2,O:1}),
  'sucrose-aqueous':Object.freeze({mass:342297,phase:'aqueous',C:12,H:22,O:11}),
  'glucose-aqueous':Object.freeze({mass:180156,phase:'aqueous',C:6,H:12,O:6}),
  'fructose-aqueous':Object.freeze({mass:180156,phase:'aqueous',C:6,H:12,O:6}),
});
function speciesMass(s:AqueousComponent):bigint {
  const actual=getSpecies(s),expected=IDENTITY[s];
  if(actual.phase!==expected.phase||actual.molarMassMgPerMol!==expected.mass||
    ELEMENTS.some(e=>actual.atoms[e]!==expected[e]))
    throw new RangeError('Unsupported component species identity');
  return BigInt(actual.molarMassMgPerMol);
}
function candidateReference(s:ReferenceStamp):ReferenceStamp {
  const stamp=assertReferenceCombination('formal-hess',[s]);
  if(stamp.referenceId!==CANDIDATE_REFERENCE_ID)
    throw new RangeError('Incompatible composition reference');
  return stamp;
}
function safeNg(n:bigint,minimum=0):number {
  return validateTransportNg(Number(n),minimum); // all accepted outputs <= 2^50
}
function masses(input:ComponentMassesNg,requireWater:boolean):ComponentMassesNg {
  exactFields(input,AQUEOUS_COMPONENTS);
  return Object.freeze({
    'water-liquid':validateTransportNg(input['water-liquid'],requireWater?1:0),
    'sucrose-aqueous':validateTransportNg(input['sucrose-aqueous']),
    'glucose-aqueous':validateTransportNg(input['glucose-aqueous']),
    'fructose-aqueous':validateTransportNg(input['fructose-aqueous']),
  });
}
function total(c:ComponentMassesNg):bigint {
  return AQUEOUS_COMPONENTS.reduce((sum,s)=>sum+BigInt(c[s]),0n);
}
export function compositionRecord(input:AqueousComposition):AqueousComposition {
  exactFields(input,['version','kind','phase','reference','temperatureMilliC','pressurePa','componentsNg']);
  if(input.version!==1||input.kind!=='aqueous-carbohydrate-composition-proposal'||
    input.phase!=='liquid-solution'||input.temperatureMilliC!==25000||input.pressurePa!==100000)
    throw new RangeError('Unsupported composition identity or reference endpoint');
  const reference=candidateReference(input.reference),componentsNg=masses(input.componentsNg,true);
  safeNg(total(componentsNg),1);
  for(const s of AQUEOUS_COMPONENTS)speciesMass(s);
  return Object.freeze({version:1,kind:'aqueous-carbohydrate-composition-proposal',
    phase:'liquid-solution',reference,temperatureMilliC:25000,pressurePa:100000,componentsNg});
}
function gcd(a:bigint,b:bigint):bigint {
  while(b!==0n){const r=a%b;a=b;b=r;}return a;
}
/** Atom-moles as exact rational strings. Integer ng may correspond to a
 * fractional micromole, so never truncate untouched components to micromoles.
 * Shared denominator LCM(modeled mg/mol) * 1e6, since 1 mg = 1e6 ng.
 * Numerators can exceed JS safe integer range; decimal strings survive JSON. */
function atomLedger(c:ComponentMassesNg) {
  const common=AQUEOUS_COMPONENTS.reduce((d,s)=>{const m=speciesMass(s);return d/gcd(d,m)*m;},1n);
  const numerators={C:0n,H:0n,O:0n};
  for(const s of AQUEOUS_COMPONENTS) {
    const n=BigInt(c[s])*(common/speciesMass(s)),atoms=getSpecies(s).atoms;
    for(const e of ELEMENTS)numerators[e]+=n*BigInt(atoms[e]);
  }
  return Object.freeze({denominator:(common*1000000n).toString(),
    numerators:Object.freeze({C:numerators.C.toString(),H:numerators.H.toString(),O:numerators.O.toString()})});
}
export function describeComposition(input:AqueousComposition) {
  const composition=compositionRecord(input),totalMassNg=safeNg(total(composition.componentsNg),1);
  return Object.freeze({composition,totalMassNg,totalMassKg:transportNgToKg(totalMassNg),
    elementAtomMol:atomLedger(composition.componentsNg),
    physicalProperties:Object.freeze({heatCapacityJPerK:null,densityKgPerM3:null,volumeM3:null,
      finiteExcessEnthalpyJ:null,finiteEnthalpyJ:null,phaseStabilityValidated:false as const}),
    executable:false as const});
}
/** Read-only projection of a structurally validated candidate binary record.
 * Does not authorize a migration, allocate an ID or consume the actual sample.
 * Local-direct records are rejected by the existing candidate validator. */
export function projectCandidateComposition(sample:CandidateSolutionSample):AqueousComposition {
  describeCandidateSolution(sample);
  return compositionRecord({version:1,kind:'aqueous-carbohydrate-composition-proposal',
    phase:'liquid-solution',reference:{schemaVersion:1,referenceId:sample.energyConvention},
    temperatureMilliC:sample.temperatureMilliC,pressurePa:sample.pressurePa,
    componentsNg:{'water-liquid':sample.solventWaterNg,'sucrose-aqueous':sample.dissolvedSucroseNg,
      'glucose-aqueous':0,'fructose-aqueous':0}});
}
function capacityRecord(input:CompositionCapacity):CompositionCapacity {
  exactFields(input,['totalMassNg','componentMaxNg','minimumRetainedWaterNg']);
  const totalMassNg=validateTransportNg(input.totalMassNg,1),
    componentMaxNg=masses(input.componentMaxNg,false),
    minimumRetainedWaterNg=validateTransportNg(input.minimumRetainedWaterNg,1);
  if(minimumRetainedWaterNg>totalMassNg||minimumRetainedWaterNg>componentMaxNg['water-liquid'])
    throw new RangeError('Inconsistent retained solvent capacity');
  return Object.freeze({totalMassNg,componentMaxNg,minimumRetainedWaterNg});
}
function identifier(s:string):void {
  if(typeof s!=='string'||s.length===0||s.length>256||s.trim()!==s)
    throw new RangeError('Invalid prospective identity');
}
function sourceRecord(input:ProspectiveSource):ProspectiveSource {
  exactFields(input,['inventoryLifecycleId','expectedRevision','sampleId','ownerId']);
  const s={...input};
  identifier(s.inventoryLifecycleId);identifier(s.ownerId);
  if(!Number.isSafeInteger(s.sampleId)||s.sampleId<=0||
    !Number.isSafeInteger(s.expectedRevision)||s.expectedRevision<0)
    throw new RangeError('Invalid prospective sample/revision');
  return Object.freeze(s);
}
// Reuse the fixed, merged equation but derive only matter terms. Verify
// exact supported stoichiometry rather than accepting a general equation.
function reactionMasses() {
  const r=SUCROSE_HYDROLYSIS;
  const expected=(side:typeof r.reactants,ids:readonly AqueousComponent[])=>
    side.length===ids.length&&ids.every(s=>side.some(t=>t.speciesId===s&&t.coefficient===1));
  if(r.id!=='sucrose-hydrolysis-aqueous'||
    !expected(r.reactants,['sucrose-aqueous','water-liquid'])||
    !expected(r.products,['glucose-aqueous','fructose-aqueous']))
    throw new RangeError('Unsupported hydrolysis stoichiometry');
  const w=speciesMass('water-liquid'),s=speciesMass('sucrose-aqueous'),
    g=speciesMass('glucose-aqueous'),f=speciesMass('fructose-aqueous');
  if(w+s!==g+f)throw new RangeError('Hydrolysis modeled molar masses do not close');
  for(const e of ELEMENTS)if(getSpecies('water-liquid').atoms[e]+getSpecies('sucrose-aqueous').atoms[e]!==
    getSpecies('glucose-aqueous').atoms[e]+getSpecies('fructose-aqueous').atoms[e])
    throw new RangeError('Hydrolysis atom equation does not close');
  return {w,s,g,f};
}
export function planHydrolysisComposition(input:AqueousComposition,request:HydrolysisProposalRequest) {
  exactFields(request,['kind','reference','extentMicromol','source','destinationOwnerId','capacity']);
  if(request.kind!=='plan-aqueous-sucrose-hydrolysis')throw new RangeError('Unsupported hydrolysis proposal kind');
  const before=describeComposition(input),reference=candidateReference(request.reference);
  assertReferenceCombination('formal-hess',[before.composition.reference,reference]);
  const source=sourceRecord(request.source),destinationOwnerId=request.destinationOwnerId;
  identifier(destinationOwnerId);
  const capacity=capacityRecord(request.capacity);
  const extentMicromol=request.extentMicromol;
  if(!Number.isSafeInteger(extentMicromol)||extentMicromol<=0)
    throw new RangeError('Expected positive integer micromole extent');
  const n=BigInt(extentMicromol),c=before.composition.componentsNg,{w,s,g,f}=reactionMasses();
  const availableWater=BigInt(c['water-liquid'])-BigInt(capacity.minimumRetainedWaterNg);
  if(availableWater<0n)throw new RangeError('Insufficient retained solvent');
  const waterLimit=availableWater/w,sucroseLimit=BigInt(c['sucrose-aqueous'])/s;
  const maximum=waterLimit<sucroseLimit?waterLimit:sucroseLimit;
  if(n>sucroseLimit)throw new RangeError('Insufficient dissolved sucrose or unrepresentable extent');
  if(n>waterLimit)throw new RangeError('Insufficient retained solvent for extent');
  const consumedNg=Object.freeze({'water-liquid':safeNg(n*w),'sucrose-aqueous':safeNg(n*s),
    'glucose-aqueous':0,'fructose-aqueous':0});
  const producedNg=Object.freeze({'water-liquid':0,'sucrose-aqueous':0,
    'glucose-aqueous':safeNg(n*g),'fructose-aqueous':safeNg(n*f)});
  const after=describeComposition({...before.composition,componentsNg:{
    'water-liquid':safeNg(BigInt(c['water-liquid'])-n*w,1),
    'sucrose-aqueous':safeNg(BigInt(c['sucrose-aqueous'])-n*s),
    'glucose-aqueous':safeNg(BigInt(c['glucose-aqueous'])+n*g),
    'fructose-aqueous':safeNg(BigInt(c['fructose-aqueous'])+n*f),
  }});
  if(after.totalMassNg>capacity.totalMassNg||AQUEOUS_COMPONENTS.some(k=>
    after.composition.componentsNg[k]>capacity.componentMaxNg[k]))
    throw new RangeError('Proposed product capacity exceeded');
  if(before.totalMassNg!==after.totalMassNg||total(consumedNg)!==total(producedNg)||
    before.elementAtomMol.denominator!==after.elementAtomMol.denominator||
    ELEMENTS.some(e=>before.elementAtomMol.numerators[e]!==after.elementAtomMol.numerators[e]))
    throw new RangeError('Exact composition conservation failed');
  return Object.freeze({kind:'aqueous-hydrolysis-composition-proposal' as const,reference,
    reactionId:SUCROSE_HYDROLYSIS.id,extentMicromol,maximumReactantExtentMicromol:Number(maximum),
    limitingReactants:Object.freeze([...(sucroseLimit===maximum?['sucrose-aqueous' as const]:[]),
      ...(waterLimit===maximum?['water-liquid' as const]:[])]),
    before,after,consumedNg,producedNg,capacity,
    lineage:Object.freeze({source,destinationOwnerId,sourceIdentityVerified:false as const,
      disposition:'retire-source-and-allocate-successor-if-authorized' as const,
      successorSampleId:null,committedRevision:null}),
    residual:Object.freeze({massNg:0,elementAtomMolNumerators:Object.freeze({C:'0',H:'0',O:'0'})}),
    energy:Object.freeze({finiteReactionHeatJ:null,heatSettlement:null,productionCompatible:false as const}),
    status:'blocked-missing-physical-energy-contract' as const,executable:false as const});
}
/** Read-only actual candidate-inventory observation. The lifecycle ID and
 * owner permission are still controller declarations; no capability is granted.
 * Never restore a duplicate inventory or allocate a successor to make a plan. */
export function planCandidateInventoryHydrolysis(inventory:PhysicalInventory,request:HydrolysisProposalRequest) {
  exactFields(request,['kind','reference','extentMicromol','source','destinationOwnerId','capacity']);
  const q={...request,source:sourceRecord(request.source)};
  if(q.source.expectedRevision!==inventory.revision)throw new RangeError('Stale candidate inventory revision');
  const sample=inventory.getCandidateSample(q.source.sampleId);
  if(!sample||!isCandidateSolution(sample)||sample.ownerId!==q.source.ownerId)
    throw new RangeError('Missing or incompatible candidate source sample/owner');
  const proposal=planHydrolysisComposition(projectCandidateComposition(sample),q);
  if(inventory.revision!==q.source.expectedRevision||inventory.getCandidateSample(sample.sampleId)!==sample)
    throw new RangeError('Stale candidate inventory observation');
  return Object.freeze({...proposal,sourceObservation:Object.freeze({
    kind:'read-only-candidate-inventory-observation' as const,
    revision:inventory.revision,sampleId:sample.sampleId,ownerId:sample.ownerId,
    sampleMatched:true as const,lifecycleIdentityVerified:false as const,ownerPermissionVerified:false as const,
    freeDestinationCapacityVerified:false as const})});
}

/** Fail-closed capability check; no API accepts a caller-provided heat
 * number, approval flag or fabricated thermodynamic contract. */
export function assertPhysicalHydrolysisSupported(reference:ReferenceStamp):never {
  candidateReference(reference);
  assertReferenceCombination('finite-hydrolysis',[reference]);
  throw new RangeError('Physical hydrolysis requires a reviewed finite mixed-solution energy contract and Architecture approval');
}
