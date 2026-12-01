import assert from 'node:assert/strict';
import { performance } from 'node:perf_hooks';
import { pathToFileURL } from 'node:url';
import { setup, water, body, reg, H, loss } from './benchmark-turnover.mjs';
import { sensibleEnergyJ } from '../.sim-test/thermal/index.js';
import { createHash } from 'node:crypto';
export const WASTE='waste-water:10', BODY='body-water:2';
export const fixture=()=>setup([water(1,BODY,35)],[body()],[reg(2,123457)]);
export const paired=s=>({inventory:s.inventory.snapshot(),consumption:s.consumption.snapshot()});
export const request=(s,startMs,endMs)=>({agentId:2,startMs,endMs,expectedInventoryRevision:s.inventory.revision});
export const totals=inv=>{
 const mass={};let sum=0, correction=0;
 for(const s of inv.samples){mass[s.materialId]=(mass[s.materialId]??0)+s.massKg;
  const y=sensibleEnergyJ(s)-correction,t=sum+y;correction=(t-sum)-y;sum=t;}
 return {mass,energy:sum};
};
export const conserve=(a,b)=>{
 const x=totals(a),y=totals(b);assert.deepEqual(y.mass,x.mass);
 assert.ok(Math.abs(x.energy-y.energy)<=1e-12*Math.max(x.energy,y.energy));
 return y.energy-x.energy;
};
const median=xs=>[...xs].sort((a,b)=>a-b)[Math.floor(xs.length/2)];
const timed=fn=>{const t=performance.now();const value=fn();return {ms:performance.now()-t,value};};
const digest=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
export function fractional({audited=false,profile=false,intervals=3600,state,afterInterval}={}){
 const s=state??fixture(),initial=paired(s),inv=s.inventory,c=s.consumption;
 const origin=c.getWaterTurnover(2).throughMs,initialWaste=c.wasteMassKg(WASTE);
 const stats={positive:{count:0,ms:0,commitMs:0,ownerMs:0,ownerCalls:0,bodyOwnerMs:0,wasteOwnerMs:0,bodyOwnerCalls:0,wasteOwnerCalls:0,operations:0},zero:{count:0,ms:0,commitMs:0,ownerMs:0,ownerCalls:0,bodyOwnerMs:0,wasteOwnerMs:0,bodyOwnerCalls:0,wasteOwnerCalls:0,operations:0}};
 let commits=0,commitMs=0,ownerMs=0,ownerCalls=0,operations=0,bodyOwnerMs=0,wasteOwnerMs=0,bodyOwnerCalls=0,wasteOwnerCalls=0;
 const transact=inv.transact,forOwner=inv.forOwner;
 if(profile){
  inv.transact=function(rev,ops){const t=performance.now();try{return transact.call(this,rev,ops);}finally{commitMs+=performance.now()-t;commits++;operations+=ops.length;}};
  inv.forOwner=function(owner){const t=performance.now();try{return forOwner.call(this,owner);}finally{const elapsed=performance.now()-t;ownerMs+=elapsed;ownerCalls++;
   if(owner===BODY){bodyOwnerMs+=elapsed;bodyOwnerCalls++;}if(owner===WASTE){wasteOwnerMs+=elapsed;wasteOwnerCalls++;}}};
 }
 const heapBefore=process.memoryUsage().heapUsed;
 const elapsed=timed(()=>{
  for(let i=0;i<intervals;i++){
   const start=origin+i*H/intervals,end=origin+(i+1)*H/intervals;
   commitMs=ownerMs=ownerCalls=operations=bodyOwnerMs=wasteOwnerMs=bodyOwnerCalls=wasteOwnerCalls=0;
   const t=performance.now(),r=audited?loss(s,start,end).receipt:c.advanceWaterTurnover(request(s,start,end));
   const bucket=stats[r.massKg>0?'positive':'zero'];
   bucket.count++;bucket.ms+=performance.now()-t;bucket.commitMs+=commitMs;bucket.ownerMs+=ownerMs;bucket.ownerCalls+=ownerCalls;bucket.operations+=operations;
   bucket.bodyOwnerMs+=bodyOwnerMs;bucket.wasteOwnerMs+=wasteOwnerMs;bucket.bodyOwnerCalls+=bodyOwnerCalls;bucket.wasteOwnerCalls+=wasteOwnerCalls;
   if(afterInterval)afterInterval(s,i+1,r);
  }
 });
 if(profile){delete inv.transact;delete inv.forOwner;}
 const heapAfter=process.memoryUsage().heapUsed, final=paired(s);
 const energyDeltaJ=conserve(initial.inventory,final.inventory);
 const row={intervals,audited,profile,elapsedMs:elapsed.ms,heapBefore,heapAfter,stats,commits,
  lossKg:c.wasteMassKg(WASTE)-initialWaste,wasteKg:c.wasteMassKg(WASTE),originMs:origin,initialSamples:initial.inventory.samples.length,initialRevision:initial.inventory.revision,bodySamples:inv.forOwner(BODY).length,wasteSamples:inv.forOwner(WASTE).length,
  samples:final.inventory.samples.length,revision:inv.revision,nextSampleId:inv.nextSampleId,
  carry:c.getWaterTurnover(2).carryNumerator,energyDeltaJ,digest:digest(final)};
 return {s,initial,final,row};
}
export function baseline(){
 const a=fractional(),b=fractional({intervals:1});
 assert.deepEqual([a.row.lossKg,a.row.carry,a.row.samples,a.row.revision,a.row.stats.positive.count,a.row.stats.zero.count],[.123046875,1511884800000,127,126,126,3474]);
 assert.deepEqual([b.row.lossKg,b.row.carry,b.row.samples,b.row.revision],[.123046875,1511884800000,2,1]);
 assert.deepEqual(a.final.consumption.waterTurnover,b.final.consumption.waterTurnover);
 assert.deepEqual(a.final.consumption.bodies,b.final.consumption.bodies);
 console.log('GAIA_TURNOVER_PERF_BASE '+JSON.stringify({subdivided:a.row,continuous:b.row}));
 return a;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)baseline();
