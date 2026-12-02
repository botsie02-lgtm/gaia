/** Versioned reference contracts, compatibility checks and read-only historical
 * boundary inspection. No executor, account mutation or save migration. */
import { getSpecies, SPECIES_IDS, CHEMICAL_REFERENCE } from '../chemistry/species.js';
import type { SpeciesId } from '../chemistry/species.js';
import { PhysicalInventory } from '../inventory/index.js';
import type { InventorySnapshot } from '../inventory/index.js';
import type { SolutionExperimentSnapshot } from '../chemistry/physical-dissolution.js';
import { LOCAL_SOLUTION_ENERGY } from '../chemistry/physical-dissolution.js';
import { planEnergyBudget } from './energy-accounting.js';
import type { EnergyRequest } from './energy-accounting.js';
import { SOLUTION_REFERENCE, planSucroseDissolution } from './solution.js';
import type { DissolutionRequest } from './solution.js';
import { SOLUTION_THERMOCHEMISTRY_REFERENCE, planBinaryDissolutionReferenceBudget,
  planDissolutionHydrolysisReferenceChain } from './solution-thermochemistry.js';
import type { BinaryDissolutionBudgetRequest, ReferenceChainRequest } from './solution-thermochemistry.js';

export const LEGACY_REFERENCE_ID='gaia-formation-reference-v1' as const;
export const LOCAL_REFERENCE_ID='gaia-local-direct-dissolution-v1' as const;
export const CANDIDATE_REFERENCE_ID='calorimetric-reference-candidate-v1' as const;
// Only this verified producer is recognized by the historical adapter. New
// producers need explicit review; current runtime version is not provenance.
export const HISTORICAL_PRODUCER_SHA='582498fec9eb7c62ac1dbc86850112b08de57358' as const;
export type ReferenceId=typeof LEGACY_REFERENCE_ID|typeof LOCAL_REFERENCE_ID|typeof CANDIDATE_REFERENCE_ID;
export interface ReferenceStamp {
  readonly schemaVersion:1;
  readonly referenceId:ReferenceId;
}
export type ReferenceOperation='formal-hess'|'legacy-budget'|'local-dissolution-budget'|
  'candidate-binary-budget'|'candidate-reference-chain'|'finite-hydrolysis'|'production-migration';
const LEGACY_FORMATION:Readonly<Record<SpeciesId,number>>=Object.freeze({
  'carbon-graphite':0,oxygen:0,'carbon-dioxide':-393510,'carbon-monoxide':-110530,
  'sucrose-solid':-2222900,'sucrose-aqueous':-2220840,'water-liquid':-285830,
  'glucose-aqueous':-1262190,'fructose-aqueous':-1259410,
});
const CANDIDATE_FORMATION=Object.freeze({
  'sucrose-solid':-2226690,'sucrose-aqueous':-2220840,'water-liquid':-285830,
  'glucose-aqueous':-1262190,'fructose-aqueous':-1259410,
});
// Pin identities and mass conventions alongside the formation data. These are
// not newly calibrated masses, nor a replacement for the production registry.
const SPECIES_IDENTITY=Object.freeze({
  'carbon-graphite':Object.freeze({phase:'solid',molarMassMgPerMol:12011}),
  oxygen:Object.freeze({phase:'gas',molarMassMgPerMol:31998}),
  'carbon-dioxide':Object.freeze({phase:'gas',molarMassMgPerMol:44009}),
  'carbon-monoxide':Object.freeze({phase:'gas',molarMassMgPerMol:28010}),
  'sucrose-solid':Object.freeze({phase:'solid',molarMassMgPerMol:342297}),
  'sucrose-aqueous':Object.freeze({phase:'aqueous',molarMassMgPerMol:342297}),
  'water-liquid':Object.freeze({phase:'liquid',molarMassMgPerMol:18015}),
  'glucose-aqueous':Object.freeze({phase:'aqueous',molarMassMgPerMol:180156}),
  'fructose-aqueous':Object.freeze({phase:'aqueous',molarMassMgPerMol:180156}),
});
const SOLUTION_SPECIES=Object.freeze(['sucrose-solid','sucrose-aqueous','water-liquid',
  'glucose-aqueous','fructose-aqueous'] as const);
const common=Object.freeze({temperatureK:298.15,pressurePa:100000,
  energyBasis:'constant-pressure-enthalpy' as const,
  pureSolid:'pure crystalline standard phase',pureLiquid:'pure liquid standard phase',
  sensibleReferenceK:298.15});
const hydrolysisSource='Goldberg, Tewari & Ahluwalia (1989), PMID 2722882';
const diluteSource='Terekhova et al. (2004), doi:10.1016/j.tca.2003.09.005';
const excessSource='IUPAC 1974, PAC 40, 391–454, VI/5';
const legacySources=Object.freeze(['CIAAW rounded atomic weights','NIST WebBook and JANAF C/O species',
  'NIST WebBook sucrose formation derived from combustion, no Washburn corrections',
  'IUPAC/IUBMB 1994 Table I','CODATA liquid water','Tewari & Goldberg (1984)',hydrolysisSource]);
export const REFERENCE_CONTRACTS=Object.freeze({
  [LEGACY_REFERENCE_ID]:Object.freeze({...common,schemaVersion:1 as const,id:LEGACY_REFERENCE_ID,
    scope:'legacy-formation-network' as const,gas:'pure ideal gas standard state',
    aqueous:'chemical ideal dilute, legacy unit molarity convention',
    formationJPerMol:LEGACY_FORMATION,speciesIdentity:SPECIES_IDENTITY,dissolutionJPerMol:2060,
    dissolutionMeaning:'formal difference only; not validated dissolution heat',
    finiteExcessModel:null,provenance:legacySources,
    validity:'Existing reference planner and authorized graphite experiments only; dissolution/hydrolysis physical coupling unsupported'}),
  [LOCAL_REFERENCE_ID]:Object.freeze({...common,schemaVersion:1 as const,id:LOCAL_REFERENCE_ID,
    scope:'isolated-calorimetric-experiment' as const,gas:null,
    aqueous:'local binary dilute sucrose-water endpoint, not a formation network',
    formationJPerMol:null,speciesIdentity:Object.freeze({
      'sucrose-solid':SPECIES_IDENTITY['sucrose-solid'],'sucrose-aqueous':SPECIES_IDENTITY['sucrose-aqueous'],
      'water-liquid':SPECIES_IDENTITY['water-liquid']}),dissolutionJPerMol:6140,
    dissolutionMeaning:'direct dilute approximation, not global formation difference',
    finiteExcessModel:null,provenance:Object.freeze(['Ramos et al. (2005), doi:10.1016/j.ijpharm.2005.04.027',
      'Gao & Rytting (1997)','Sprint 009 binary model and Sprint 010 isolated physical experiment']),
    validity:'Binary selected feed; solute/water mass ratio <=0.001; pure planner 20–30 C; isolated physical experiment feeds and solution at 25 C'}),
  [CANDIDATE_REFERENCE_ID]:Object.freeze({...common,schemaVersion:1 as const,id:CANDIDATE_REFERENCE_ID,
    scope:'candidate-five-species-network' as const,gas:null,
    aqueous:'chemical ideal dilute, unit molality standard with limiting partial molar enthalpy',
    formationJPerMol:CANDIDATE_FORMATION,speciesIdentity:Object.freeze({
      'sucrose-solid':SPECIES_IDENTITY['sucrose-solid'],'sucrose-aqueous':SPECIES_IDENTITY['sucrose-aqueous'],
      'water-liquid':SPECIES_IDENTITY['water-liquid'],'glucose-aqueous':SPECIES_IDENTITY['glucose-aqueous'],
      'fructose-aqueous':SPECIES_IDENTITY['fructose-aqueous']}),dissolutionJPerMol:5850,
    dissolutionMeaning:'measured dilute proxy for limiting enthalpy, not exact infinite dilution',
    finiteExcessModel:Object.freeze({id:'iupac-sucrose-binary-excess-v1',temperatureK:298.15,
      maxMolalityMolPerKg:2,linearJkgPerMol2:563.2,quadraticJkg2PerMol3:-29.50,source:excessSource}),
    provenance:Object.freeze(['IUPAC/IUBMB 1994 Table I','CODATA liquid water',
      'Tewari & Goldberg (1984)',hydrolysisSource,diluteSource,excessSource]),
    validity:'Reference-only five species; pure binary final 25 C, pure feeds 20–30 C, m<=2; finite mixed-sugar heat unsupported; not production approved'}),
});
function keys(o:object,required:readonly string[],optional:readonly string[]=[]):void {
  if(!o||typeof o!=='object'||Array.isArray(o)||required.some(k=>!Object.hasOwn(o,k))||
    Object.keys(o).some(k=>!required.includes(k)&&!optional.includes(k)))
    throw new TypeError('Unknown or missing reference contract fields');
}
function id(v:unknown):ReferenceId {
  if(typeof v!=='string'||!Object.hasOwn(REFERENCE_CONTRACTS,v))
    throw new RangeError('Unknown thermochemical reference');
  return v as ReferenceId;
}
export function referenceStamp(referenceId:ReferenceId):ReferenceStamp {
  return Object.freeze({schemaVersion:1,referenceId:id(referenceId)});
}
function checkedStamp(s:ReferenceStamp):ReferenceId {
  keys(s,['schemaVersion','referenceId']);
  if(s.schemaVersion!==1)throw new RangeError('Unsupported reference stamp version');
  return id(s.referenceId);
}
/** Compatibility only, never ownership, physical feasibility or authorization.
 * Missing tags are not defaulted; all supplied terms must share one dataset. */
export function assertReferenceCombination(operation:ReferenceOperation,stamps:readonly ReferenceStamp[]):ReferenceStamp {
  if(!Array.isArray(stamps)||stamps.length===0||stamps.length>256)
    throw new RangeError('Expected explicit bounded reference stamps');
  const first=checkedStamp(stamps[0]!);
  for(const s of stamps)if(checkedStamp(s)!==first)throw new RangeError('Incompatible thermochemical references');
  const supported=operation==='formal-hess'?(first===LEGACY_REFERENCE_ID||first===CANDIDATE_REFERENCE_ID):
    operation==='legacy-budget'?first===LEGACY_REFERENCE_ID:
    operation==='local-dissolution-budget'?first===LOCAL_REFERENCE_ID:
    operation==='candidate-binary-budget'||operation==='candidate-reference-chain'?first===CANDIDATE_REFERENCE_ID:false;
  if(!supported)throw new RangeError('Unsupported operation for thermochemical reference');
  return referenceStamp(first);
}
function verifySpeciesIdentity(speciesIds:readonly SpeciesId[]):void {
  for(const s of speciesIds){
    const actual=getSpecies(s),expected=SPECIES_IDENTITY[s];
    if(actual.phase!==expected.phase||actual.molarMassMgPerMol!==expected.molarMassMgPerMol||
      actual.molarMassKgPerMol!==expected.molarMassMgPerMol/1e6)
      throw new RangeError('Runtime species identity no longer matches reference version');
  }
}
function verifyLegacyRegistry():void {
  verifySpeciesIdentity(SPECIES_IDS);
  if(CHEMICAL_REFERENCE.temperatureK!==298.15||CHEMICAL_REFERENCE.pressurePa!==100000||
    CHEMICAL_REFERENCE.convention!=='standard-formation-enthalpy'||
    SPECIES_IDS.length!==Object.keys(LEGACY_FORMATION).length||
    new Set(SPECIES_IDS).size!==Object.keys(LEGACY_FORMATION).length||
    SPECIES_IDS.some(s=>getSpecies(s).formationEnthalpyJPerMol!==LEGACY_FORMATION[s]))
    throw new RangeError('Runtime formation registry no longer matches legacy reference version');
}
function verifyCandidate():void {
  verifySpeciesIdentity(SOLUTION_SPECIES);
  const c=SOLUTION_THERMOCHEMISTRY_REFERENCE;
  if(c.id!==CANDIDATE_REFERENCE_ID||c.temperatureK!==298.15||c.pressurePa!==100000||
    c.convention!=='chemical-standard-ideal-dilute-solute-pure-solvent'||
    c.dissolutionJPerMol!==5850||c.hydrolysisJPerMol!==-14930||
    c.isomerizationJPerMol!==2780||c.netHydrolysisOfCrystalJPerMol!==-9080||
    Object.keys(c.formationJPerMol).length!==SOLUTION_SPECIES.length||
    Object.keys(CANDIDATE_FORMATION).some(k=>{
      const s=k as keyof typeof CANDIDATE_FORMATION;return c.formationJPerMol[s]!==CANDIDATE_FORMATION[s];
    }))throw new RangeError('Runtime candidate no longer matches reference version');
}
function verifyLocal():void {
  verifySpeciesIdentity(['sucrose-solid','sucrose-aqueous','water-liquid']);
  if(LOCAL_SOLUTION_ENERGY!=='local-direct-dissolution-reference'||
    SOLUTION_REFERENCE.model!=='binary-sucrose-water-v1'||SOLUTION_REFERENCE.diluteDissolutionJPerMol!==6140||
    SOLUTION_REFERENCE.temperatureC!==25||SOLUTION_REFERENCE.pressurePa!==100000||
    SOLUTION_REFERENCE.maxDiluteSoluteToWaterRatio!==0.001)
    throw new RangeError('Runtime local dissolution model no longer matches reference version');
}
/** Formal standard-state Hess cycle, no finite heat or executable allocation. */
export function referenceHessCycle(stamp:ReferenceStamp) {
  const reference=assertReferenceCombination('formal-hess',[stamp]);
  const h=reference.referenceId===LEGACY_REFERENCE_ID?LEGACY_FORMATION:CANDIDATE_FORMATION;
  const dissolutionJPerMol=h['sucrose-aqueous']-h['sucrose-solid'];
  const hydrolysisJPerMol=h['glucose-aqueous']+h['fructose-aqueous']-h['sucrose-aqueous']-h['water-liquid'];
  const netJPerMol=h['glucose-aqueous']+h['fructose-aqueous']-h['sucrose-solid']-h['water-liquid'];
  if(dissolutionJPerMol+hydrolysisJPerMol!==netJPerMol)throw new RangeError('Hess cycle mismatch');
  return Object.freeze({reference,dissolutionJPerMol,hydrolysisJPerMol,netJPerMol,
    finiteChainHeatJ:null,executable:false as const});
}
export function planVersionedLegacyBudget(stamp:ReferenceStamp,request:EnergyRequest) {
  const reference=assertReferenceCombination('legacy-budget',[stamp]);verifyLegacyRegistry();
  return Object.freeze({reference,budget:planEnergyBudget(request),executable:false as const});
}
export function planVersionedLocalBudget(stamp:ReferenceStamp,request:DissolutionRequest) {
  const reference=assertReferenceCombination('local-dissolution-budget',[stamp]);verifyLocal();
  if(request.mode!=='energy-budget')throw new RangeError('Expected local energy-budget request');
  return Object.freeze({reference,budget:planSucroseDissolution(request),executable:false as const});
}
// Validate the actual delegated reference and excess values against the
// pinned manifest. A changed coefficient must not masquerade as this version.
// The tolerance is solely arithmetic, not experimental accuracy.
function verifyNumber(actual:number,expected:number):void {
  if(!Number.isFinite(actual)||!Number.isFinite(expected)||
    Math.abs(actual-expected)>64*Number.EPSILON*Math.max(Math.abs(actual),Math.abs(expected)))
    throw new RangeError('Delegated budget no longer matches reference version');
}
export function planVersionedCandidateBinary(stamp:ReferenceStamp,request:BinaryDissolutionBudgetRequest) {
  const reference=assertReferenceCombination('candidate-binary-budget',[stamp]);verifyCandidate();
  const budget=planBinaryDissolutionReferenceBudget(request);
  const manifest=REFERENCE_CONTRACTS[CANDIDATE_REFERENCE_ID],model=manifest.finiteExcessModel;
  const n=request.crystalNg/342297000000,m=n/(request.solventWaterNg/1e12);
  const excess=model.linearJkgPerMol2*m+model.quadraticJkg2PerMol3*m*m;
  if(budget.referenceId!==reference.referenceId||budget.temperatureMilliC!==25000||
    budget.pressurePa!==100000||budget.executable!==false||m>model.maxMolalityMolPerKg+4*Number.EPSILON)
    throw new RangeError('Delegated binary reference boundary changed');
  verifyNumber(budget.soluteMol,n);verifyNumber(budget.molalityMolPerKgWater,m);
  verifyNumber(budget.diluteReferenceJ,n*manifest.dissolutionJPerMol);
  verifyNumber(budget.excessJPerMol,excess);verifyNumber(budget.excessEnthalpyJ,n*excess);
  return Object.freeze({reference,budget,executable:false as const});
}
export function planVersionedCandidateChain(stamp:ReferenceStamp,request:ReferenceChainRequest) {
  const reference=assertReferenceCombination('candidate-reference-chain',[stamp]);verifyCandidate();
  const budget=planDissolutionHydrolysisReferenceChain(request);
  const expected=referenceHessCycle(reference),extent=BigInt(request.extentMicromol);
  if(budget.referenceId!==reference.referenceId||budget.executable!==false||
    BigInt(budget.dissolutionReferenceMicroJ)!==extent*BigInt(expected.dissolutionJPerMol)||
    BigInt(budget.hydrolysisReferenceMicroJ)!==extent*BigInt(expected.hydrolysisJPerMol)||
    BigInt(budget.netReferenceMicroJ)!==extent*BigInt(expected.netJPerMol)||
    budget.finiteChainHeatJ!==null||budget.finiteHydrolysisHeatJ!==null||budget.productMixedExcessJ!==null||
    budget.mixedSolutionHeatCapacityJPerK!==null||budget.mixedSolutionDensityKgPerM3!==null)
    throw new RangeError('Delegated reference chain boundary changed');
  return Object.freeze({reference,budget,executable:false as const});
}

export interface HistoricalProvenance {
  /** Trusted controller identity for the original inventory lifecycle. */
  readonly boundaryId:string;
  readonly producerCommit:string;
}
export type HistoricalSnapshot=InventorySnapshot|SolutionExperimentSnapshot;
/** Detached metadata only. Restore an ephemeral validation copy using the
 * existing structural validators; never publish it or return a new store.
 * Unknown producer or injected tags reject instead of being silently stripped. */
export function inspectHistoricalReferenceBoundary(snapshot:HistoricalSnapshot,origin:HistoricalProvenance) {
  keys(origin,['boundaryId','producerCommit']);
  if(typeof origin.boundaryId!=='string'||!origin.boundaryId.trim()||origin.boundaryId!==origin.boundaryId.trim()||
    origin.producerCommit!==HISTORICAL_PRODUCER_SHA)throw new RangeError('Unverified historical producer or boundary');
  if(!snapshot||typeof snapshot!=='object')throw new TypeError('Expected historical snapshot');
  const identity=Object.freeze({schemaVersion:1 as const,boundaryId:origin.boundaryId,producerCommit:origin.producerCommit});
  if(snapshot.version===1){
    keys(snapshot,['version','revision','nextSampleId','samples'],['referenceChemistry']);
    if(!Array.isArray(snapshot.samples))throw new TypeError('Expected historical samples');
    for(const sample of snapshot.samples)keys(sample,['sampleId','ownerId','materialId','phase','massKg','temperatureC']);
    if(Object.hasOwn(snapshot,'referenceChemistry')){
      keys(snapshot.referenceChemistry!,['graphiteOwnerId','oxygenOwnerId','productOwnerId','heatAccountId',
        'referencePressurePa','capacityJ','receivedJ'],['thermalOwnerId']);
      verifyLegacyRegistry();
    }
    const checked=PhysicalInventory.restore(snapshot).snapshot();
    const account=checked.referenceChemistry;
    return Object.freeze({...identity,snapshotVersion:1 as const,revision:checked.revision,nextSampleId:checked.nextSampleId,
      mode:account?'legacy-reference-account' as const:'matter-only' as const,
      reference:account?referenceStamp(LEGACY_REFERENCE_ID):null,
      // Actual historical recorded receipt balance, not a new or spendable store.
      account:account?Object.freeze({id:account.heatAccountId,receivedJ:account.receivedJ,
        capacityJ:account.capacityJ,reference:referenceStamp(LEGACY_REFERENCE_ID),spendable:false as const}):null,
      localSolutionIds:Object.freeze([] as number[]),executable:false as const});
  }
  if(snapshot.version===2){
    verifyLocal();
    const checked=PhysicalInventory.restoreSolutionExperiment(snapshot).solutionSnapshot();
    const localSolutionIds=checked.samples.filter(s=>'kind' in s&&s.kind==='binary-sucrose-water').map(s=>s.sampleId);
    return Object.freeze({...identity,snapshotVersion:2 as const,revision:checked.revision,nextSampleId:checked.nextSampleId,
      mode:'isolated-local-experiment' as const,reference:referenceStamp(LOCAL_REFERENCE_ID),
      account:null,localSolutionIds:Object.freeze(localSolutionIds),executable:false as const});
  }
  throw new RangeError('Unsupported historical snapshot version');
}
/** The candidate is not approved for production. A proposal carries only the
 * original boundary metadata; there is deliberately no new snapshot, account
 * credit, debit, reference reassignment or conversion function. */
export function assessReferenceMigration(snapshot:HistoricalSnapshot,origin:HistoricalProvenance,target:ReferenceStamp) {
  if(checkedStamp(target)!==CANDIDATE_REFERENCE_ID)throw new RangeError('Only candidate migration assessment supported');
  const source=inspectHistoricalReferenceBoundary(snapshot,origin);
  const blockers=source.mode==='isolated-local-experiment'?
    ['preserve-local-experiment-history','no-local-to-global-solution-conversion','mixed-solution-thermodynamics-missing']:
    source.mode==='legacy-reference-account'?
      ['preserve-legacy-account-history','no-cross-reference-account-relabel','production-reference-approval-required']:
      ['matter-only-has-no-formation-account','explicit-new-authority-registration-required'];
  return Object.freeze({source,target:referenceStamp(CANDIDATE_REFERENCE_ID),status:'blocked' as const,
    blockers:Object.freeze(blockers),executable:false as const});
}
/** Exact integer microJ sensitivity, not an energy budget or offset. */
export function referenceSensitivity(extentMicromol:number) {
  if(!Number.isSafeInteger(extentMicromol)||extentMicromol<=0)throw new RangeError('Expected positive integer micromoles');
  const scaled=(v:number):number=>{
    const x=BigInt(v)*BigInt(extentMicromol),limit=BigInt(Number.MAX_SAFE_INTEGER);
    if(x>limit||x<-limit)throw new RangeError('Reference sensitivity exceeds safe integer microJ');
    return Number(x);
  };
  const old=referenceHessCycle(referenceStamp(LEGACY_REFERENCE_ID));
  const next=referenceHessCycle(referenceStamp(CANDIDATE_REFERENCE_ID));
  return Object.freeze({extentMicromol,legacyDissolutionMicroJ:scaled(old.dissolutionJPerMol),
    candidateDissolutionMicroJ:scaled(next.dissolutionJPerMol),localDirectMicroJ:scaled(6140),
    candidateMinusLegacyMicroJ:scaled(next.dissolutionJPerMol-old.dissolutionJPerMol),
    localMinusCandidateMicroJ:scaled(6140-next.dissolutionJPerMol),
    localMinusLegacyMicroJ:scaled(6140-old.dissolutionJPerMol),
    candidateSolidFormationDifferenceMicroJ:scaled(CANDIDATE_FORMATION['sucrose-solid']-LEGACY_FORMATION['sucrose-solid']),
    legacyNetMicroJ:scaled(old.netJPerMol),candidateNetMicroJ:scaled(next.netJPerMol),
    observedDissolutionSpreadMicroJ:scaled(6140-5760),
    diagnosticOnly:true as const,executable:false as const});
}
