/** Privileged World adapter: finite explicitly authorized food, no metabolism. */
import type {Agent,FoodSource,Position,World} from './model.js';
import type {AgentAction} from './agents/index.js';
import {getFoodProfile,SUCROSE_FOOD_PROFILE} from './biology/nutrition/index.js';
import type {NutritionOptions} from './biology/nutrition/index.js';
import {resourceOwnerId} from './resource-actions/index.js';
import {resolved} from './world-biology.js';
import type {ResolvedAction} from './world-biology.js';

export interface FoodSourceOptions extends Readonly<Position>{
 readonly materialId:string; readonly foodProfileId:string; readonly massKg:number; readonly temperatureC:number;
}
export interface WorldFeedingOptions{
 readonly sources:readonly FoodSourceOptions[];
 readonly biologicalProfileId:string;
 readonly doseKg:number;
 readonly digestiveCapacityKg:number;
 readonly hungerReliefPerKg:number;
}
const grid=(n:number,zero=false)=>Number.isSafeInteger(n*1024)&&(zero?n>=0:n>0);
export function createFeedingConfig(input:WorldFeedingOptions):WorldFeedingOptions{
 if(!input||!Array.isArray(input.sources)||!input.sources.length||
   input.biologicalProfileId!==SUCROSE_FOOD_PROFILE.biologicalProfileId||
   !grid(input.doseKg)||!grid(input.digestiveCapacityKg,true)||
   !Number.isFinite(input.hungerReliefPerKg)||input.hungerReliefPerKg<0||
   !Number.isFinite(input.digestiveCapacityKg*input.hungerReliefPerKg))
   throw new RangeError('Invalid feeding configuration');
 const positions=new Set<string>();let total=0;
 const sources=input.sources.map(s=>{
   if(!s||!Number.isSafeInteger(s.x)||!Number.isSafeInteger(s.y)||!grid(s.massKg)||
     !Number.isFinite(s.temperatureC)||s.temperatureC< -273.15)throw new RangeError('Invalid food source');
   const profile=getFoodProfile(s.foodProfileId);
   if(s.materialId!==profile.materialId||input.biologicalProfileId!==profile.biologicalProfileId)
     throw new RangeError('Ineligible food profile or material');
   const key=s.x+':'+s.y;if(positions.has(key))throw new RangeError('Duplicate food source position');
   positions.add(key);total+=s.massKg*1024;if(!Number.isSafeInteger(total))throw new RangeError('Food mass exceeds exact grid');
   return Object.freeze({x:s.x,y:s.y,massKg:s.massKg,temperatureC:s.temperatureC,materialId:profile.materialId,foodProfileId:profile.id});
 });
 return Object.freeze({sources:Object.freeze(sources),biologicalProfileId:input.biologicalProfileId,
   doseKg:input.doseKg,digestiveCapacityKg:input.digestiveCapacityKg,hungerReliefPerKg:input.hungerReliefPerKg});
}
export function allocateFoodSources(world:World):void{
 if(!world.feeding)return;
 const sources:FoodSource[]=world.feeding.sources.map(s=>{
   const p=getFoodProfile(s.foodProfileId);
   return {id:world.nextEntityId++,kind:'food-source',x:s.x,y:s.y,materialId:p.materialId,phase:p.phase,
     foodProfileId:p.id,biologicalProfileId:p.biologicalProfileId,availableKg:s.massKg};
 });
 Object.defineProperty(world,'foodSources',{value:Object.freeze(sources),enumerable:true});
}
export function nutritionRegistration(world:World):NutritionOptions|undefined{
 const cfg=world.feeding;if(!cfg)return undefined;
 return {sources:world.foodSources!.map(s=>({sourceOwnerId:resourceOwnerId('deposit',s.id),foodProfileId:s.foodProfileId})),
   individuals:world.agents.map(a=>({agentId:a.id,biologicalProfileId:cfg.biologicalProfileId,
     capacityKg:cfg.digestiveCapacityKg,hungerReliefPerKg:cfg.hungerReliefPerKg}))};
}
export function bindFoodSources(world:World):void{
 for(const s of world.foodSources??[]){
   Object.defineProperty(s,'availableKg',{get:()=>world.physicalInventory!.forOwner(resourceOwnerId('deposit',s.id))
     .filter(v=>v.materialId===s.materialId&&v.phase===s.phase).reduce((n,v)=>n+v.massKg,0),enumerable:true});
   Object.freeze(s);
 }
}
export function individualFeeding(world:World,agent:Agent){
 if(!world.feeding||!world.consumption)return undefined;
 const n=world.consumption.getNutrition(agent.id);
 return Object.freeze({doseKg:world.feeding.doseKg,freeCapacityKg:n.capacityKg-world.consumption.digestiveMassKg(agent.id),
   sequence:n.lastFeedingSequence+1,biologicalProfileId:n.biologicalProfileId});
}
/** Scenario grants all explicitly registered eligible agents access to food
 * on their own passable tile. Registry, profile and revision validated again
 * by the single authority; no direct inventory mutation. */
export function executeFeed(world:World,agent:Agent,action:Extract<AgentAction,{kind:'feed'}>):ResolvedAction{
 const reject=(why:string)=>resolved(world,agent,'feed','rejected',why);
 const c=world.consumption,inv=world.physicalInventory,cfg=world.feeding;
 const source=world.foodSources?.find(s=>s.id===action.targetId);
 if(!c||!inv||!cfg||!source||!world.agents.includes(agent))return reject('unauthorized-source-or-agent');
 if(source.foodProfileId!==action.foodProfileId)return reject('food-profile-mismatch');
 if(source.x!==agent.x||source.y!==agent.y||world.terrain[source.y*world.width+source.x]==='water')
   return reject('not-at-food-source');
 let receipt;
 try{
   const n=c.getNutrition(agent.id);
   if(n.biologicalProfileId!==source.biologicalProfileId)return reject('ineligible-biological-profile');
   receipt=c.feed({kind:'feed',agentId:agent.id,foodProfileId:action.foodProfileId,
     sourceOwnerId:resourceOwnerId('deposit',source.id),sequence:action.sequence,
     expectedInventoryRevision:inv.revision,massKg:cfg.doseKg});
 }catch(error){
   if(error instanceof RangeError||error instanceof TypeError)return reject('feed-rejected');
   throw error;
 }
 world.history.append({tick:world.tick,kind:'biology.fed',actorId:agent.id,targetId:source.id,
   details:{...receipt,physiology:{...receipt.physiology},movements:receipt.movements.map(s=>({...s}))}});
 return Object.freeze({...resolved(world,agent,'feed'),feeding:receipt});
}
