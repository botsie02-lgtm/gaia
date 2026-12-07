/** World scheduling only. Biology owns demand, selection and commit. */
import type {World,Agent} from './model.js';
import type {PhysicalInventory} from './inventory/index.js';
import type {PhysicalConsumption,SolventProvisioningRegistration,SolventProvisioningReceipt} from './biology/consumption/index.js';
import {copyProvisioning} from './biology/metabolism/provisioning.js';
import {createDigestiveSolventPolicy,scheduleDigestiveSolventInterval} from './biology/metabolism/solvent-scheduling.js';
import type {DigestiveSolventPolicy} from './biology/metabolism/solvent-scheduling.js';
export interface WorldDigestiveSolventOptions extends Omit<SolventProvisioningRegistration,'agentId'>,
 Omit<DigestiveSolventPolicy,'agentId'> {readonly fineTransport:false}
export function createWorldSolventConfig(input:WorldDigestiveSolventOptions):WorldDigestiveSolventOptions{
 if(!input||typeof input!=='object'||Array.isArray(input)||input.fineTransport!==false)
  throw new RangeError('Digestive solvent requires explicit fineTransport:false');
 // Temporary ID validates scenario parameters; it does not register an owner.
 const p=createDigestiveSolventPolicy({...input,agentId:1});
 const r=copyProvisioning({...input,agentId:1},0);
 return Object.freeze({version:p.version,digestiveCapacityNg:r.digestiveCapacityNg,
  absorbedCapacityNg:r.absorbedCapacityNg,totalWaterCapacityNg:r.totalWaterCapacityNg,
  rateNgPerHour:r.rateNgPerHour,solventToFoodPermille:p.solventToFoodPermille,
  maxTargetNg:p.maxTargetNg,bodyReserveQuanta:p.bodyReserveQuanta,maxSelections:p.maxSelections,fineTransport:false});
}
export function solventRegistration(w:World):readonly SolventProvisioningRegistration[]|undefined{
 const cfg=w.digestiveSolvent;if(!cfg)return undefined;
 return w.agents.map(a=>({agentId:a.id,digestiveCapacityNg:cfg.digestiveCapacityNg,
  absorbedCapacityNg:cfg.absorbedCapacityNg,totalWaterCapacityNg:cfg.totalWaterCapacityNg,rateNgPerHour:cfg.rateNgPerHour}));
}
interface Controller{
 readonly inventory:PhysicalInventory;
 readonly consumption:PhysicalConsumption;
 readonly agents:ReadonlyMap<number,Agent>;
 readonly policies:ReadonlyMap<number,DigestiveSolventPolicy>;
 readonly latest:Map<number,SolventProvisioningReceipt>;
}
const controllers=new WeakMap<World,Controller>();
export function initializeWorldSolvent(w:World):void{
 const cfg=w.digestiveSolvent,c=w.consumption,inv=w.physicalInventory;
 if(!cfg||!c||!inv||!w.waterTurnover||!w.feeding||!w.drinking||!w.biology||
  w.tick!==0||w.enhancedTick?.phase!=='ready'||controllers.has(w)||w.agents.length>14)
  throw new Error('Expected fresh bounded paired solvent World');
 const agents=new Map(w.agents.map(a=>[a.id,a]));
 if(agents.size!==w.agents.length)throw new Error('Duplicate solvent individual');
 const policies=new Map(w.agents.map(a=>[a.id,createDigestiveSolventPolicy({...cfg,agentId:a.id})]));
 const latest=new Map<number,SolventProvisioningReceipt>();
 controllers.set(w,{inventory:inv,consumption:c,agents,policies,latest});
 Object.defineProperty(w,'digestiveSolvent',{value:cfg,enumerable:true,writable:false,configurable:false});
 for(const a of w.agents){const id=a.id;
  Object.defineProperty(a,'latestSolventProvisioning',{enumerable:true,configurable:false,get:()=>latest.get(id)});}
 assertWorldSolventBoundary(w,0);
}
function controller(w:World):Controller{
 const c=controllers.get(w);
 if(!c||!w.digestiveSolvent||w.physicalInventory!==c.inventory||w.consumption!==c.consumption||
  !w.waterTurnover||!w.enhancedTick)throw new Error('Missing paired World solvent authority');
 return c;
}
export function assertWorldSolventBoundary(w:World,tick:number):void{
 if(!w.digestiveSolvent)return;
 const c=controller(w),cfg=w.digestiveSolvent,ms=w.waterTurnover!.tickDurationMs;
 const registered=c.consumption.snapshot().solventProvisioning?.individuals;
 if(!Number.isSafeInteger(tick*ms)||!registered||registered.length!==c.agents.size||
  w.agents.length!==c.agents.size||new Set(w.agents.map(a=>a.id)).size!==c.agents.size)
  throw new Error('Solvent registry or time changed');
 for(const a of w.agents){
  if(c.agents.get(a.id)!==a)throw new Error('Solvent individual identity changed');
  const state=c.consumption.getSolventProvisioning(a.id);
  c.consumption.assertSolventTransportRegistration(c.inventory,a.id,cfg.digestiveCapacityNg,cfg.absorbedCapacityNg);
  if(state.totalWaterCapacityNg!==cfg.totalWaterCapacityNg||state.rateNgPerHour!==cfg.rateNgPerHour||
   state.throughMs!==tick*ms||c.consumption.getWaterTurnover(a.id).throughMs!==tick*ms)
   throw new Error('Solvent stage does not match World time or registration');
  if(tick>0&&(a.lastOutcome?.tick!==tick||a.adaptiveState?.pending||a.recoveryState?.pending||
   c.latest.get(a.id)?.endMs!==tick*ms||a.lastOutcome.solventProvisioning!==c.latest.get(a.id)))
   throw new Error('Unresolved solvent individual stage');
 }
}
export function provisionWorldSolvent(w:World,a:Agent):SolventProvisioningReceipt{
 const c=controller(w),p=w.enhancedTick!,policy=c.policies.get(a.id),ms=w.waterTurnover!.tickDurationMs;
 if(!policy||c.agents.get(a.id)!==a||p.phase!=='turnover'||p.agentId!==a.id||w.tick<=0)
  throw new Error('Unauthorized World solvent stage');
 p.phase='provisioning';
 const revision=c.inventory.revision;
 const {receipt:r}=scheduleDigestiveSolventInterval(c.inventory,c.consumption,policy,
  {startMs:(w.tick-1)*ms,endMs:w.tick*ms,expectedInventoryRevision:revision});
 // Preserve the actual receipt even if publication or later stages fail.
 c.latest.set(a.id,r);
 if(r.massNg>0)w.history.append({tick:w.tick,kind:'biology.solvent_provisioned',actorId:a.id,
  details:{version:r.version,policyVersion:policy.version,status:r.status,agentId:r.agentId,
   startMs:r.startMs,endMs:r.endMs,sourceOwnerId:r.sourceOwnerId,destinationOwnerId:r.destinationOwnerId,
   materialId:r.materialId,phase:r.phase,massNg:r.massNg,massKg:r.massKg,
   inventoryRevisionBefore:revision,inventoryRevision:r.inventoryRevision,after:{...r.after},
   movements:r.movements.map(m=>({...m}))}});
 return r;
}
