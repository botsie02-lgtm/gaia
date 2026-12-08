/** World-only authorization of existing conservative waste maintenance.
 * No live sample handles retained by the scheduler; historical receipts are evidence. */
import type {World} from './model.js';
import {WasteMaintenance,MAX_MAINTENANCE_OWNERS,MAX_MAINTENANCE_PAIRS} from './inventory/maintenance/index.js';
import type {MaintenanceCursor,MaintenanceReceipt} from './inventory/maintenance/index.js';
import type {PhysicalInventory,SampleId} from './inventory/index.js';
import type {PhysicalConsumption,WasteWaterOwnerId} from './biology/consumption/index.js';
import {wasteWaterOwnerId} from './biology/consumption/index.js';
import {assertWorldSolventBoundary} from './world-digestive-solvent.js';
import {thermalContacts} from './environment/index.js';

export interface WorldWasteMaintenanceOptions{
 readonly isolatedWaste:true;
 readonly cadenceTicks:number;
 readonly minFragmentsPerOwner:number;
 readonly maxOwners:number;
 readonly maxPairs:number;
 readonly maxPairsPerOwner:number;
 /** Explicit union of protected live IDs; [] certifies no external reservations.
  * This is not a reservation authority. No external identity-sensitive processes
  * may run against waste in this isolated World lifecycle. */
 readonly protectedSampleIds:readonly SampleId[];
}
export interface WorldWasteMaintenanceState{
 readonly cursor:MaintenanceCursor;
 readonly lastCheckedTick:number|null;
 readonly lastReceipt:MaintenanceReceipt|null;
 readonly protectedSampleIds:readonly SampleId[];
}
interface Controller{
 readonly scheduler:WasteMaintenance;
 readonly inventory:PhysicalInventory;
 readonly consumption:PhysicalConsumption;
 readonly owners:readonly WasteWaterOwnerId[];
 protectedSampleIds:readonly SampleId[];
 lastCheckedTick:number|null;
 lastReceipt:MaintenanceReceipt|null;
}
const controllers=new WeakMap<World,Controller>();
function integer(n:number,min:number,max:number,label:string){
 if(!Number.isSafeInteger(n)||n<min||n>max)throw new RangeError('Invalid waste maintenance '+label);
}
function exclusions(ids:readonly SampleId[],inventory?:PhysicalInventory):readonly SampleId[]{
 if(!Array.isArray(ids)||ids.length>256||new Set(ids).size!==ids.length)
  throw new RangeError('Explicit unique waste maintenance protections (max 256) required');
 for(const id of ids){integer(id,1,Number.MAX_SAFE_INTEGER,'protected ID');
  if(inventory&&!inventory.get(id))throw new RangeError('Protected sample is not live');}
 return Object.freeze([...ids].sort((a,b)=>a-b));
}
export function createWorldWasteMaintenanceConfig(input:WorldWasteMaintenanceOptions):WorldWasteMaintenanceOptions{
 if(!input||input.isolatedWaste!==true)throw new RangeError('Waste maintenance requires explicit isolated waste authorization');
 integer(input.cadenceTicks,1,Number.MAX_SAFE_INTEGER,'cadence');
 integer(input.minFragmentsPerOwner,2,Number.MAX_SAFE_INTEGER,'fragment threshold');
 integer(input.maxOwners,1,MAX_MAINTENANCE_OWNERS,'owner budget');
 integer(input.maxPairs,1,MAX_MAINTENANCE_PAIRS,'pair budget');
 integer(input.maxPairsPerOwner,1,input.maxPairs,'per-owner budget');
 return Object.freeze({isolatedWaste:true,cadenceTicks:input.cadenceTicks,minFragmentsPerOwner:input.minFragmentsPerOwner,
  maxOwners:input.maxOwners,maxPairs:input.maxPairs,maxPairsPerOwner:input.maxPairsPerOwner,
  protectedSampleIds:exclusions(input.protectedSampleIds)});
}
export function initializeWorldWasteMaintenance(w:World,config:WorldWasteMaintenanceOptions):void{
 if(w.tick!==0||controllers.has(w)||!w.physicalInventory||!w.consumption||!w.waterTurnover||!w.enhancedTick)
  throw new Error('Expected fresh paired turnover World');
 const inventory=w.physicalInventory,consumption=w.consumption;
 const owners=w.agents.map(a=>wasteWaterOwnerId(a.id)).sort();
 const registered=consumption.snapshot().waterTurnover!.wasteOwners;
 if(JSON.stringify(owners)!==JSON.stringify(registered))throw new Error('Unexpected waste owner registry');
 const c:Controller={inventory,consumption,owners:Object.freeze(owners),
  scheduler:WasteMaintenance.initialize({inventory,consumption,trustedPairedAuthority:true}),
  protectedSampleIds:exclusions(config.protectedSampleIds,inventory),lastCheckedTick:null,lastReceipt:null};
 controllers.set(w,c);
 Object.defineProperty(w,'wasteMaintenance',{value:config,enumerable:true});
 Object.defineProperty(w,'wasteMaintenanceState',{enumerable:true,get:()=>Object.freeze({
  cursor:c.scheduler.snapshot(),lastCheckedTick:c.lastCheckedTick,lastReceipt:c.lastReceipt,protectedSampleIds:c.protectedSampleIds})});
}
function controller(w:World):Controller{
 const c=controllers.get(w);
 if(!c||!w.wasteMaintenance||w.wasteMaintenance.isolatedWaste!==true||!w.waterTurnover||
  w.physicalInventory!==c.inventory||w.consumption!==c.consumption||!w.enhancedTick)
  throw new Error('Missing paired isolated waste maintenance authority');
 return c;
}
export function preflightWorldWasteMaintenance(w:World):void{
 const c=controller(w),p=w.enhancedTick!;
 if(p.phase!=='ready'||p.completedTick!==w.tick)throw new Error('Expected quiescent World before waste maintenance');
 if(c.lastCheckedTick!==null&&c.lastCheckedTick>w.tick)throw new Error('Invalid waste maintenance tick');
 exclusions(c.protectedSampleIds,c.inventory);
}
/** Privileged quiescent-boundary update of the complete exclusion list.
 * Current World does not create sample-specific reservations. An external
 * caller must not run any other live identity-sensitive waste process. */
export function setWorldWasteMaintenanceProtections(w:World,ids:readonly SampleId[]):void{
 preflightWorldWasteMaintenance(w);
 const c=controller(w);c.protectedSampleIds=exclusions(ids,c.inventory);
}
/** Called only by stepWorld after every individual and environment completed.
 * The scheduler receives a certified completed ready boundary; the World stays
 * in the dedicated maintenance phase to block reentry and direct actions. */
export function runWorldWasteMaintenance(w:World):void{
 const c=controller(w),cfg=w.wasteMaintenance!,p=w.enhancedTick!;
 if(p.phase!=='maintenance'||p.agentId!==null||p.completedTick!==w.tick||w.tick<=0||
  w.tick%cfg.cadenceTicks!==0||(c.lastCheckedTick!==null&&c.lastCheckedTick>=w.tick))
  throw new Error('Unauthorized waste maintenance boundary');
 for(const a of w.agents){
  if(a.lastOutcome?.tick!==w.tick||a.adaptiveState?.pending||a.recoveryState?.pending||
   c.consumption.getWaterTurnover(a.id).throughMs!==w.tick*w.waterTurnover!.tickDurationMs)
   throw new Error('Unresolved individual work before waste maintenance');
 }
 assertWorldSolventBoundary(w,w.tick);
 // This registry was explicitly registered at bootstrap. It excludes all
 // spatial owners, body-water, digestive-food and source owners. The current
 // thermal scheduler only constructs hub/structure contacts; check its live
 // graph too so a future expanded contact policy fails closed.
 const state=c.consumption.snapshot(),registered=state.waterTurnover!.wasteOwners;
 if(JSON.stringify(registered)!==JSON.stringify(c.owners))throw new Error('Waste registry changed');
 const ownerSet=new Set<string>(c.owners);
 if(w.thermal&&thermalContacts(w).some(e=>ownerSet.has(e.ownerId)||
  ownerSet.has(c.inventory.get(e.a)?.ownerId??'')||ownerSet.has(c.inventory.get(e.b)?.ownerId??'')))
  throw new Error('Waste participates in thermal contacts');
 const protectedSampleIds=exclusions(c.protectedSampleIds,c.inventory),protectedSet=new Set(protectedSampleIds);
 const eligibleOwners=c.owners.filter(owner=>{
  const samples=c.inventory.forOwner(owner).filter(s=>!protectedSet.has(s.sampleId));
  if(samples.length<cfg.minFragmentsPerOwner)return false;
  const temperatures=new Set<number>();
  for(const s of samples){
   if(s.materialId!=='water'||s.phase!=='liquid')throw new Error('Incompatible waste holdings');
   if(temperatures.has(s.temperatureC))return true;
   temperatures.add(s.temperatureC);
  }
  return false;
 });
 // No scheduler call when no compatible fragmented owner exists; the
 // deterministic cadence check itself is still recorded. Eligibility churn
 // means the scheduler's fixed-set fairness guarantee is conditional.
 c.lastCheckedTick=w.tick;
 if(!eligibleOwners.length)return;
 const receipt=c.scheduler.run({boundary:{phase:'ready',tick:w.tick,completedTick:p.completedTick,
  expectedInventoryRevision:c.inventory.revision},eligibleOwners,protectedSampleIds,
  maxOwners:cfg.maxOwners,maxPairs:cfg.maxPairs,maxPairsPerOwner:cfg.maxPairsPerOwner});
 c.lastReceipt=receipt;
 if(receipt.combinations||receipt.status==='failed'||receipt.status==='partial-failure'){
  w.history.append({tick:w.tick,kind:'inventory.waste_maintenance',details:{
   status:receipt.status,revisionBefore:receipt.revisionBefore,revisionAfter:receipt.revisionAfter,
   combinations:receipt.combinations,retiredIds:receipt.retiredIds,createdIds:receipt.createdIds,
   cursorBefore:{...receipt.cursorBefore},cursorAfter:{...receipt.cursorAfter},
   attempts:receipt.attempts.map(a=>({...a,consolidation:a.consolidation?{...a.consolidation,
    lineage:a.consolidation.lineage.map(l=>({...l}))}:null}))}});
 }
 if(receipt.status==='failed'||receipt.status==='partial-failure')
  throw new Error('Waste maintenance failed: '+receipt.status);
}
